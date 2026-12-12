import type { UsageTotals } from 'genai-web';
import { formatCostUsd, formatSeconds } from '../utils/format';

type Props = {
  totals: UsageTotals;
  showCost: boolean;
};

/** 期間の合計。 */
export const UsageSummary = ({ totals, showCost }: Props) => {
  const items: { label: string; value: string }[] = [
    { label: '回数', value: `${totals.calls.toLocaleString('ja-JP')} 回` },
    { label: '入力トークン', value: totals.promptTokens.toLocaleString('ja-JP') },
    { label: '出力トークン', value: totals.completionTokens.toLocaleString('ja-JP') },
    { label: '平均の秒数', value: `${formatSeconds(totals.avgLatencySec)} 秒` },
    ...(showCost ? [{ label: '推計費用', value: formatCostUsd(totals.estimatedCostUsd) }] : []),
    { label: '失敗', value: `${totals.failedCalls.toLocaleString('ja-JP')} 回` },
    { label: '予算などで止めた', value: `${totals.blockedCalls.toLocaleString('ja-JP')} 回` },
    { label: '中断', value: `${totals.abortedCalls.toLocaleString('ja-JP')} 回` },
  ];

  return (
    <section className='mt-6'>
      <h2 className='text-std-18B-160'>合計</h2>
      <dl className='mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-std-16N-170 sm:grid-cols-2'>
        {items.map((item) => (
          <div
            key={item.label}
            className='flex justify-between gap-4 border-b border-solid-gray-300 py-1'
          >
            <dt>{item.label}</dt>
            <dd className='text-right'>{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className='mt-2 text-std-16N-170 text-solid-gray-600'>
        失敗・予算などで止めた・中断の回数は、回数の内数です。
      </p>
    </section>
  );
};
