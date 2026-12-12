import type { UsageRow } from 'genai-web';
import { formatSeconds } from '../utils/format';
import { computeModelStats } from '../utils/modelStats';

type Props = {
  rows: UsageRow[];
};

const formatAvg = (n: number): string => n.toLocaleString('ja-JP', { maximumFractionDigits: 1 });

/** モデルごとの実測（モデル選びの手がかり）。 */
export const ModelStatsTable = ({ rows }: Props) => {
  const stats = computeModelStats(rows);

  return (
    <section className='mt-8'>
      <h2 className='text-std-18B-160'>モデルごとの実測</h2>
      <p className='mt-2 text-std-16N-170 text-solid-gray-600'>
        この機械で実際にかかった時間です。平均の秒数は、日・機能ごとの平均を回数で重み付けして出しています。
      </p>
      <div className='mt-3 overflow-x-auto'>
        <table className='w-full min-w-[40rem] border-collapse text-std-16N-170'>
          <thead>
            <tr className='border-b border-solid-gray-420 text-left'>
              <th scope='col' className='py-2 pr-3'>
                モデル
              </th>
              <th scope='col' className='py-2 pr-3 text-right'>
                回数
              </th>
              <th scope='col' className='py-2 pr-3 text-right'>
                1回あたりの平均の秒数
              </th>
              <th scope='col' className='py-2 pr-3 text-right'>
                1回あたりの平均の入力トークン
              </th>
              <th scope='col' className='py-2 text-right'>
                1回あたりの平均の出力トークン
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.model} className='border-b border-solid-gray-300 align-top'>
                <th scope='row' className='py-2 pr-3 text-left font-normal wrap-anywhere'>
                  {s.model}
                </th>
                <td className='py-2 pr-3 text-right'>{s.calls.toLocaleString('ja-JP')}</td>
                <td className='py-2 pr-3 text-right'>{formatSeconds(s.avgLatencySec)} 秒</td>
                <td className='py-2 pr-3 text-right'>{formatAvg(s.avgPromptTokens)}</td>
                <td className='py-2 text-right'>{formatAvg(s.avgCompletionTokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
