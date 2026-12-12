import type { UsageRow } from 'genai-web';
import { describe, expect, it } from 'vitest';
import {
  budgetWarningText,
  formatCostUsd,
  formatSecondsFromMs,
  responseUsageText,
} from '../../../src/features/usage/utils/format';
import { computeModelStats } from '../../../src/features/usage/utils/modelStats';
import { defaultPeriod, validatePeriod } from '../../../src/features/usage/utils/period';
import { useCaseLabel } from '../../../src/features/usage/utils/useCaseLabel';

const row = (partial: Partial<UsageRow>): UsageRow => ({
  date: '2026-12-06',
  model: 'm',
  useCase: 'predict_stream',
  calls: 1,
  failedCalls: 0,
  blockedCalls: 0,
  abortedCalls: 0,
  promptTokens: 0,
  completionTokens: 0,
  avgLatencySec: 0,
  estimatedCostUsd: 0,
  ...partial,
});

describe('format', () => {
  it('ミリ秒を小数 1 桁の秒にする', () => {
    expect(formatSecondsFromMs(546)).toBe('0.5');
    expect(formatSecondsFromMs(12_340)).toBe('12.3');
    expect(formatSecondsFromMs(0)).toBe('0.0');
  });

  it('費用は小さい値でも 0 にしない', () => {
    expect(formatCostUsd(0)).toBe('$0');
    expect(formatCostUsd(1.234)).toBe('$1.23');
    expect(formatCostUsd(0.0012)).toBe('$0.0012');
    expect(formatCostUsd(0.000034)).toBe('$0.000034');
    expect(formatCostUsd(0.00123456)).toBe('$0.0012');
    expect(formatCostUsd(0.0000004)).toBe('$0.000001 未満');
  });

  it('応答の 1 行は大きな数に区切りを入れる', () => {
    expect(
      responseUsageText({
        model: 'x',
        promptTokens: 12345,
        completionTokens: 678,
        latencyMs: 2050,
        estimatedCostUsd: 0,
      }),
    ).toBe('入力 12,345・出力 678 トークン／2.0 秒／x');
  });

  it('予算の割合は切り捨てる', () => {
    expect(budgetWarningText({ scope: 'daily', ratio: 0.999 })).toBe(
      '今日の LLM の予算の 99% を使いました',
    );
    expect(budgetWarningText({ scope: 'monthly', ratio: 1 })).toBe(
      '今月の LLM の予算の上限に達しました。cloud のモデルは止まります',
    );
  });
});

describe('period', () => {
  it('既定は今日までの 30 日（両端を含む）', () => {
    expect(defaultPeriod(new Date(2026, 11, 6))).toEqual({ from: '2026-11-07', to: '2026-12-06' });
    expect(defaultPeriod(new Date(2026, 0, 10))).toEqual({ from: '2025-12-12', to: '2026-01-10' });
  });

  it('92 日までは通し、93 日は止める', () => {
    expect(validatePeriod('2026-01-01', '2026-04-02')).toBeUndefined(); // 92 日
    expect(validatePeriod('2026-01-01', '2026-04-03')).toBe('期間は 92 日以内にしてください。');
  });

  it('同じ日は通す', () => {
    expect(validatePeriod('2026-12-06', '2026-12-06')).toBeUndefined();
  });

  it('開始が終了より後なら止める', () => {
    expect(validatePeriod('2026-12-07', '2026-12-06')).toBe(
      '開始日は終了日より前の日にしてください。',
    );
  });

  it('読めない日付・存在しない日・空は止める', () => {
    const msg = '開始日と終了日を正しい日付で入力してください。';
    expect(validatePeriod('', '2026-12-06')).toBe(msg);
    expect(validatePeriod('2026-02-30', '2026-03-01')).toBe(msg);
    expect(validatePeriod('2026/12/01', '2026-12-06')).toBe(msg);
  });
});

describe('useCaseLabel', () => {
  it('既知の機能は日本語にする', () => {
    expect(useCaseLabel('predict_stream')).toBe('チャット');
    expect(useCaseLabel('predict')).toBe('チャット（ストリームなし）');
    expect(useCaseLabel('predict_title')).toBe('会話のタイトル');
    expect(useCaseLabel('rag')).toBe('ナレッジ集');
    expect(useCaseLabel('law_rag')).toBe('法令調査');
    expect(useCaseLabel('code_interpreter')).toBe('データ分析');
    expect(useCaseLabel('judge')).toBe('判定');
  });

  it('知らない値はそのまま返す', () => {
    expect(useCaseLabel('new_feature')).toBe('new_feature');
    expect(useCaseLabel('toString')).toBe('toString');
  });
});

describe('computeModelStats', () => {
  it('空の時は空', () => {
    expect(computeModelStats([])).toEqual([]);
  });

  it('秒数は回数で重み付けした平均、トークン数は回数で割った平均', () => {
    const stats = computeModelStats([
      row({ model: 'a', calls: 1, avgLatencySec: 10, promptTokens: 100, completionTokens: 10 }),
      row({
        model: 'a',
        useCase: 'rag',
        calls: 3,
        avgLatencySec: 2,
        promptTokens: 300,
        completionTokens: 90,
      }),
      row({ model: 'b', calls: 2, avgLatencySec: 1, promptTokens: 20, completionTokens: 4 }),
    ]);
    expect(stats).toEqual([
      { model: 'a', calls: 4, avgLatencySec: 4, avgPromptTokens: 100, avgCompletionTokens: 25 },
      { model: 'b', calls: 2, avgLatencySec: 1, avgPromptTokens: 10, avgCompletionTokens: 2 },
    ]);
  });

  it('回数が 0 の行は数えない', () => {
    expect(computeModelStats([row({ model: 'z', calls: 0, avgLatencySec: 5 })])).toEqual([]);
  });
});
