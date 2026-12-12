import type { UsageRow } from 'genai-web';

export type ModelStat = {
  model: string;
  calls: number;
  /** 1 回あたりの平均の秒数（行ごとの平均を回数で重み付けした平均） */
  avgLatencySec: number;
  /** 1 回あたりの平均の入力トークン数 */
  avgPromptTokens: number;
  /** 1 回あたりの平均の出力トークン数 */
  avgCompletionTokens: number;
};

/**
 * 期間の行をモデルごとにまとめる（モデル選びの手がかり）。
 * 回数が 0 の行は平均に入れない。回数の多い順（同じ回数はモデル名の順）に並べる。
 */
export const computeModelStats = (rows: UsageRow[]): ModelStat[] => {
  const acc = new Map<
    string,
    { calls: number; latencyWeighted: number; promptTokens: number; completionTokens: number }
  >();

  for (const row of rows) {
    if (row.calls <= 0) {
      continue;
    }
    const cur = acc.get(row.model) ?? {
      calls: 0,
      latencyWeighted: 0,
      promptTokens: 0,
      completionTokens: 0,
    };
    cur.calls += row.calls;
    cur.latencyWeighted += row.avgLatencySec * row.calls;
    cur.promptTokens += row.promptTokens;
    cur.completionTokens += row.completionTokens;
    acc.set(row.model, cur);
  }

  return [...acc.entries()]
    .map(([model, v]) => ({
      model,
      calls: v.calls,
      avgLatencySec: v.latencyWeighted / v.calls,
      avgPromptTokens: v.promptTokens / v.calls,
      avgCompletionTokens: v.completionTokens / v.calls,
    }))
    .sort((a, b) => b.calls - a.calls || a.model.localeCompare(b.model));
};
