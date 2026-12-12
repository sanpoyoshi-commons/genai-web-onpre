import type { GetUsageResponse } from 'genai-web';
import useSWR from 'swr';
import { genUApiFetcher } from '@/lib/fetcher';

/**
 * 自分の LLM の使用量（日・モデル・機能ごと）。period が無い時は呼ばない。
 * period は画面で確かめた YYYY-MM-DD だけを渡す。
 */
export const useUsage = (period: { from: string; to: string } | undefined) => {
  const key = period
    ? `usage?from=${encodeURIComponent(period.from)}&to=${encodeURIComponent(period.to)}`
    : null;
  return useSWR<GetUsageResponse>(key, genUApiFetcher);
};
