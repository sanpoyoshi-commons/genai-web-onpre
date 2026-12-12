import type { LlmBudgetWarning, LlmUsage } from 'genai-web';

const formatCount = (n: number): string => n.toLocaleString('ja-JP');

/** ミリ秒を小数 1 桁の秒にする（546 → "0.5"）。 */
export const formatSecondsFromMs = (ms: number): string => (ms / 1000).toFixed(1);

/** 秒を小数 1 桁にする。 */
export const formatSeconds = (sec: number): string => sec.toFixed(1);

const MIN_SHOWN_COST_USD = 0.000001;

/**
 * 推計費用（USD）を出す。小さい値でも 0 に丸めない。
 * - 1 以上：小数 2 桁（$1.23）
 * - 1 未満：有効数字 2 桁（$0.0012、$0.000034）
 * - 0 より大きく 0.000001 未満：「$0.000001 未満」
 * - 0：$0
 */
export const formatCostUsd = (usd: number): string => {
  if (usd <= 0) {
    return '$0';
  }
  if (usd >= 1) {
    return `$${usd.toFixed(2)}`;
  }
  if (usd < MIN_SHOWN_COST_USD) {
    return `$${MIN_SHOWN_COST_USD.toFixed(6)} 未満`;
  }
  return `$${new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2 }).format(usd)}`;
};

/** 応答の下に出す 1 行（例「入力 45・出力 2 トークン／0.5 秒／gemma4:e2b」）。 */
export const responseUsageText = (usage: LlmUsage): string => {
  const parts = [
    `入力 ${formatCount(usage.promptTokens)}・出力 ${formatCount(usage.completionTokens)} トークン`,
    `${formatSecondsFromMs(usage.latencyMs)} 秒`,
    usage.model,
  ];
  if (usage.estimatedCostUsd > 0) {
    parts.push(`推計 ${formatCostUsd(usage.estimatedCostUsd)}`);
  }
  return parts.join('／');
};

/**
 * 予算の予告の文。割合は切り捨てる（0.999 を 100% と出さない）。
 * 1 以上は上限に達したことを伝える。
 */
export const budgetWarningText = (warning: LlmBudgetWarning): string => {
  const period = warning.scope === 'monthly' ? '今月' : '今日';
  if (warning.ratio >= 1) {
    return `${period}の LLM の予算の上限に達しました。cloud のモデルは止まります`;
  }
  return `${period}の LLM の予算の ${Math.floor(warning.ratio * 100)}% を使いました`;
};
