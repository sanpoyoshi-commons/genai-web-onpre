import type { UsageRow } from 'genai-web';
import { formatCostUsd, formatSeconds } from '../utils/format';
import { useCaseLabel } from '../utils/useCaseLabel';

type Props = {
  rows: UsageRow[];
  showCost: boolean;
};

/** 日・モデル・機能ごとの行（api の行のまま）。 */
export const UsageTable = ({ rows, showCost }: Props) => {
  return (
    <section className='mt-8'>
      <h2 className='text-std-18B-160'>日・モデル・機能ごと</h2>
      <div className='mt-3 overflow-x-auto'>
        <table className='w-full min-w-[48rem] border-collapse text-std-16N-170'>
          <thead>
            <tr className='border-b border-solid-gray-420 text-left'>
              <th scope='col' className='py-2 pr-3'>
                日
              </th>
              <th scope='col' className='py-2 pr-3'>
                モデル
              </th>
              <th scope='col' className='py-2 pr-3'>
                機能
              </th>
              <th scope='col' className='py-2 pr-3 text-right'>
                回数
              </th>
              <th scope='col' className='py-2 pr-3 text-right'>
                入力トークン
              </th>
              <th scope='col' className='py-2 pr-3 text-right'>
                出力トークン
              </th>
              <th scope='col' className='py-2 pr-3 text-right'>
                平均の秒数
              </th>
              {showCost && (
                <th scope='col' className='py-2 pr-3 text-right'>
                  推計費用
                </th>
              )}
              <th scope='col' className='py-2 text-right'>
                失敗・止めた・中断
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={`${r.date}-${r.model}-${r.useCase}`}
                className='border-b border-solid-gray-300 align-top'
              >
                <th scope='row' className='py-2 pr-3 text-left font-normal whitespace-nowrap'>
                  {r.date}
                </th>
                <td className='py-2 pr-3 wrap-anywhere'>{r.model}</td>
                <td className='py-2 pr-3'>{useCaseLabel(r.useCase)}</td>
                <td className='py-2 pr-3 text-right'>{r.calls.toLocaleString('ja-JP')}</td>
                <td className='py-2 pr-3 text-right'>{r.promptTokens.toLocaleString('ja-JP')}</td>
                <td className='py-2 pr-3 text-right'>
                  {r.completionTokens.toLocaleString('ja-JP')}
                </td>
                <td className='py-2 pr-3 text-right'>{formatSeconds(r.avgLatencySec)} 秒</td>
                {showCost && (
                  <td className='py-2 pr-3 text-right'>{formatCostUsd(r.estimatedCostUsd)}</td>
                )}
                <td className='py-2 text-right'>
                  {r.failedCalls}・{r.blockedCalls}・{r.abortedCalls}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
