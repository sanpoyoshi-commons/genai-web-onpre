// LLM の使用量（-onpre 追加）。api のストリームの最後の行と GET /api/usage の形。

/** 予算の予告。cloud の経路で予算が設定されていて、当日か当月の合計が 75% 以上の時だけ付く。 */
export type LlmBudgetWarning = {
  scope: 'daily' | 'monthly';
  /** 予算に対する使用の割合（0 以上。1 を超えることがある） */
  ratio: number;
};

/** 1 回の応答の使用量。ストリームが最後まで届いた時だけ、最後の行に付く。 */
export type LlmUsage = {
  model: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  /** 推計の費用（USD）。ローカルのモデルは 0 */
  estimatedCostUsd: number;
  budgetWarning?: LlmBudgetWarning;
};

export type UsageTotals = {
  calls: number;
  /** calls の内数 */
  failedCalls: number;
  /** calls の内数（予算や価格表で止めた回数） */
  blockedCalls: number;
  /** calls の内数（利用者の切断） */
  abortedCalls: number;
  promptTokens: number;
  completionTokens: number;
  avgLatencySec: number;
  estimatedCostUsd: number;
};

export type UsageRow = UsageTotals & {
  /** YYYY-MM-DD（timeZone で区切った日） */
  date: string;
  model: string;
  /** 機能の名前。知らない値が来ることもある */
  useCase: string;
};

export type GetUsageResponse = {
  from: string;
  to: string;
  timeZone: string;
  rows: UsageRow[];
  totals: UsageTotals;
};
