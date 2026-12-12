import type { LlmUsage } from 'genai-web';
import { createWithEqualityFn as create } from 'zustand/traditional';

/**
 * チャットの応答ごとの使用量（その場で受け取った分だけ）。
 *
 * 画面の id（チャットの状態と同じ pathname）→ messageId → 使用量 の形でメモリにだけ持つ。
 * 会話として記録するメッセージには入れない（api にも localStorage にも保存しない）。
 * そのため、リロードや履歴から開き直した会話には出ない。過去の分は使用量の画面で見る。
 */
type ResponseUsageState = {
  usages: { [chatKey: string]: { [messageId: string]: LlmUsage } };
  setUsage: (chatKey: string, messageId: string, usage: LlmUsage) => void;
  removeUsage: (chatKey: string, messageId: string) => void;
  clearUsages: (chatKey: string) => void;
};

export const useResponseUsageStore = create<ResponseUsageState>((set) => ({
  usages: {},
  setUsage: (chatKey, messageId, usage) =>
    set((state) => ({
      usages: {
        ...state.usages,
        [chatKey]: { ...state.usages[chatKey], [messageId]: usage },
      },
    })),
  removeUsage: (chatKey, messageId) =>
    set((state) => {
      const current = state.usages[chatKey];
      if (!current || !(messageId in current)) {
        return state;
      }
      const { [messageId]: _removed, ...rest } = current;
      return { usages: { ...state.usages, [chatKey]: rest } };
    }),
  clearUsages: (chatKey) =>
    set((state) => {
      if (!state.usages[chatKey]) {
        return state;
      }
      const { [chatKey]: _removed, ...rest } = state.usages;
      return { usages: rest };
    }),
}));

// 以下はチャットの状態（React の外）から呼ぶための入口。

/** 応答の使用量を覚える。messageId の無いメッセージ（チャット以外の経路）は無視する。 */
export const recordResponseUsage = (
  chatKey: string,
  messageId: string | undefined,
  usage: LlmUsage,
): void => {
  if (messageId) {
    useResponseUsageStore.getState().setUsage(chatKey, messageId, usage);
  }
};

/** 生成を始める前に、その応答の前の使用量を消す（再生成・続きの生成で古い値を出さない）。 */
export const forgetResponseUsage = (chatKey: string, messageId: string | undefined): void => {
  if (messageId) {
    useResponseUsageStore.getState().removeUsage(chatKey, messageId);
  }
};

/** 会話を初期化・切り替える時に、その画面の使用量をすべて消す。 */
export const forgetChatUsages = (chatKey: string): void => {
  useResponseUsageStore.getState().clearUsages(chatKey);
};
