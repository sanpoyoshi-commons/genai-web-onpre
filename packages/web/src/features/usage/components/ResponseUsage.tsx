import { useResponseUsageStore } from '../stores/useResponseUsageStore';
import { budgetWarningText, responseUsageText } from '../utils/format';

type Props = {
  /** チャットの状態の id（画面の pathname） */
  chatKey: string;
  messageId?: string;
};

/**
 * 応答の下に、その回の使用量を 1 行で出す。使用量を受け取っていない応答（生成中・エラー・切断・
 * 履歴から開いた会話）には何も出さない。
 */
export const ResponseUsage = ({ chatKey, messageId }: Props) => {
  const usage = useResponseUsageStore((state) =>
    messageId ? state.usages[chatKey]?.[messageId] : undefined,
  );

  if (!usage) {
    return null;
  }

  const warning = usage.budgetWarning;

  return (
    <div className='mt-1 text-right text-dns-14N-120'>
      <p className='text-solid-gray-536'>
        <span className='sr-only'>この応答の使用量：</span>
        {responseUsageText(usage)}
      </p>
      {warning && (
        <p className={`mt-1 ${warning.ratio >= 1 ? 'text-error-2' : 'text-solid-gray-800'}`}>
          注意：{budgetWarningText(warning)}
        </p>
      )}
    </div>
  );
};
