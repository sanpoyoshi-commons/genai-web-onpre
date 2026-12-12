import { act, render, screen } from '@testing-library/react';
import type { LlmUsage } from 'genai-web';
import { afterEach, describe, expect, it } from 'vitest';
import { ResponseUsage } from '../../../src/features/usage/components/ResponseUsage';
import { useResponseUsageStore } from '../../../src/features/usage/stores/useResponseUsageStore';

const KEY = '/chat';
const BASE: LlmUsage = {
  model: 'gemma4:e2b',
  promptTokens: 45,
  completionTokens: 2,
  latencyMs: 546,
  estimatedCostUsd: 0,
};

const put = (usage: LlmUsage, messageId = 'm1') =>
  act(() => useResponseUsageStore.getState().setUsage(KEY, messageId, usage));

describe('ResponseUsage', () => {
  afterEach(() => {
    act(() => useResponseUsageStore.getState().clearUsages(KEY));
  });

  it('使用量が無い応答には何も出さない', () => {
    const { container } = render(<ResponseUsage chatKey={KEY} messageId='m1' />);
    expect(container.innerHTML).toBe('');
  });

  it('messageId が無いメッセージには何も出さない', () => {
    put(BASE);
    const { container } = render(<ResponseUsage chatKey={KEY} />);
    expect(container.innerHTML).toBe('');
  });

  it('費用が 0 の時は推計を出さない', () => {
    put(BASE);
    render(<ResponseUsage chatKey={KEY} messageId='m1' />);
    expect(screen.getByText('入力 45・出力 2 トークン／0.5 秒／gemma4:e2b')).toBeTruthy();
    expect(screen.queryByText(/推計/)).toBeNull();
    expect(screen.getByText('この応答の使用量：').className).toContain('sr-only');
  });

  it('費用が 0 より大きい時は推計を足す', () => {
    put({ ...BASE, model: 'cloud-model', estimatedCostUsd: 0.0012 });
    render(<ResponseUsage chatKey={KEY} messageId='m1' />);
    expect(
      screen.getByText('入力 45・出力 2 トークン／0.5 秒／cloud-model／推計 $0.0012'),
    ).toBeTruthy();
  });

  it('今日の予算の予告を出す', () => {
    put({ ...BASE, budgetWarning: { scope: 'daily', ratio: 0.82 } });
    render(<ResponseUsage chatKey={KEY} messageId='m1' />);
    expect(screen.getByText('注意：今日の LLM の予算の 82% を使いました')).toBeTruthy();
  });

  it('今月の予算の予告を出す', () => {
    put({ ...BASE, budgetWarning: { scope: 'monthly', ratio: 0.75 } });
    render(<ResponseUsage chatKey={KEY} messageId='m1' />);
    expect(screen.getByText('注意：今月の LLM の予算の 75% を使いました')).toBeTruthy();
  });

  it('上限に達した時はその旨を出す', () => {
    put({ ...BASE, budgetWarning: { scope: 'daily', ratio: 1.05 } });
    render(<ResponseUsage chatKey={KEY} messageId='m1' />);
    expect(
      screen.getByText('注意：今日の LLM の予算の上限に達しました。cloud のモデルは止まります'),
    ).toBeTruthy();
  });

  it('ほかの画面の使用量は出さない', () => {
    act(() => useResponseUsageStore.getState().setUsage('/other', 'm1', BASE));
    const { container } = render(<ResponseUsage chatKey={KEY} messageId='m1' />);
    expect(container.innerHTML).toBe('');
    act(() => useResponseUsageStore.getState().clearUsages('/other'));
  });
});
