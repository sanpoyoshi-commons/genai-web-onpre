import { InvokeExAppHistory } from 'genai-web';
import { useRef, useState } from 'react';
import { useFetchExAppHistory } from './useFetchInvokedExAppHistory';

type Inputs = InvokeExAppHistory['inputs'];

type LoadState =
  | { key: string; status: 'loading' }
  | { key: string; status: 'error' }
  | { key: string; status: 'loaded'; inputs: Inputs };

const historyKey = (history: InvokeExAppHistory) =>
  `${history.teamId}/${history.exAppId}/${history.createdDate}`;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// 入力以外（出力・状態など）は、常に最新の一覧の行の値を使う。
const withInputs = (history: InvokeExAppHistory, inputs: Inputs): InvokeExAppHistory => ({
  ...history,
  inputs,
  inputsOffloaded: false,
});

/**
 * 実行履歴の入力（inputs）を、必要になったときに揃える。
 *
 * 一覧 API は、ストレージに退避した大きな入力を読まずに `inputs: {}` と
 * `inputsOffloaded: true` で返す。その行に限り、`ensureInputs` を呼んだ時点で
 * 詳細 API から 1 件だけ取り直し、以後は取り直した値を使う。印の無い行は
 * 詳細 API を呼ばず、一覧の行をそのまま返す。
 */
export const useHistoryInputs = (history: InvokeExAppHistory | undefined) => {
  const { fetchExAppHistory } = useFetchExAppHistory();
  const [state, setState] = useState<LoadState | null>(null);
  const loadedRef = useRef<{ key: string; inputs: Inputs } | null>(null);
  const pendingRef = useRef<{ key: string; promise: Promise<InvokeExAppHistory | null> } | null>(
    null,
  );

  const key = history ? historyKey(history) : '';
  const current = state?.key === key ? state : null;
  const needsFetch = history?.inputsOffloaded === true;

  /** 入力の揃った履歴。退避された行で、まだ取り直していなければ undefined。 */
  const historyWithInputs: InvokeExAppHistory | undefined = !history
    ? undefined
    : !needsFetch
      ? history
      : current?.status === 'loaded'
        ? withInputs(history, current.inputs)
        : undefined;

  /** 入力の揃った履歴を返す。取り直しに失敗したら null。 */
  const ensureInputs = async (): Promise<InvokeExAppHistory | null> => {
    if (!history) {
      return null;
    }
    if (!needsFetch) {
      return history;
    }
    if (loadedRef.current?.key === key) {
      return withInputs(history, loadedRef.current.inputs);
    }
    if (pendingRef.current?.key === key) {
      return pendingRef.current.promise;
    }

    setState({ key, status: 'loading' });
    const promise = (async () => {
      try {
        const detail = await fetchExAppHistory(history);
        if (!detail || detail.inputsOffloaded === true || !isObject(detail.inputs)) {
          throw new Error('The history detail did not include inputs');
        }
        loadedRef.current = { key, inputs: detail.inputs };
        setState({ key, status: 'loaded', inputs: detail.inputs });
        return withInputs(history, detail.inputs);
      } catch (error) {
        console.error('Failed to load history inputs:', error);
        setState({ key, status: 'error' });
        return null;
      } finally {
        if (pendingRef.current?.key === key) {
          pendingRef.current = null;
        }
      }
    })();
    pendingRef.current = { key, promise };
    return promise;
  };

  return {
    historyWithInputs,
    isLoadingInputs: current?.status === 'loading',
    hasInputsError: current?.status === 'error',
    ensureInputs,
  };
};
