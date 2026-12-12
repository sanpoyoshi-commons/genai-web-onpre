import { fireEvent, render, screen, within } from '@testing-library/react';
import type { GetUsageResponse } from 'genai-web';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockUseUsage } = vi.hoisted(() => ({ mockUseUsage: vi.fn() }));

vi.mock('@/features/usage/hooks/useUsage', () => ({ useUsage: mockUseUsage }));

import { UsagePage } from '../../../src/features/usage/UsagePage';

const TOTALS = {
  calls: 3,
  failedCalls: 1,
  blockedCalls: 0,
  abortedCalls: 0,
  promptTokens: 135,
  completionTokens: 143,
  avgLatencySec: 4.5,
  estimatedCostUsd: 0,
};

const LOCAL: GetUsageResponse = {
  from: '2026-11-07',
  to: '2026-12-06',
  timeZone: 'UTC',
  rows: [
    {
      date: '2026-12-06',
      model: 'gemma4:e2b',
      useCase: 'predict_stream',
      calls: 2,
      failedCalls: 0,
      blockedCalls: 0,
      abortedCalls: 0,
      promptTokens: 90,
      completionTokens: 141,
      avgLatencySec: 6.4,
      estimatedCostUsd: 0,
    },
    {
      date: '2026-12-06',
      model: 'gemma4:e2b',
      useCase: 'mystery',
      calls: 1,
      failedCalls: 1,
      blockedCalls: 0,
      abortedCalls: 0,
      promptTokens: 45,
      completionTokens: 2,
      avgLatencySec: 0.7,
      estimatedCostUsd: 0,
    },
  ],
  totals: TOTALS,
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/usage']}>
      <UsagePage />
    </MemoryRouter>,
  );

const lastPeriodArg = () => mockUseUsage.mock.calls[mockUseUsage.mock.calls.length - 1][0];

describe('UsagePage', () => {
  beforeEach(() => {
    mockUseUsage.mockReset();
    mockUseUsage.mockReturnValue({ data: LOCAL, error: undefined, isLoading: false });
  });

  it('区切りのタイムゾーン・合計・表・モデルごとの実測を出す', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: '使用量' })).toBeTruthy();
    expect(screen.getByText(/日付は UTC で区切っています/)).toBeTruthy();
    expect(screen.getByText('この機械で実際にかかった時間です。', { exact: false })).toBeTruthy();
    expect(screen.getByText('チャット')).toBeTruthy();
    // 知らない機能の名前はそのまま出す
    expect(screen.getByText('mystery')).toBeTruthy();
    // 見出しのセルには scope が付く
    for (const th of screen.getAllByRole('columnheader')) {
      expect(th.getAttribute('scope')).toBe('col');
    }
    // モデルごとの実測：重み付きの平均 (6.4*2 + 0.7*1) / 3 = 4.5
    const statsTable = screen.getByRole('heading', { name: 'モデルごとの実測' }).parentElement!;
    expect(within(statsTable).getByText('4.5 秒')).toBeTruthy();
  });

  it('費用が 0 の時は推計費用の列を出さず、注を出す', () => {
    renderPage();
    expect(screen.queryByRole('columnheader', { name: '推計費用' })).toBeNull();
    expect(screen.getByText('ローカルのモデルは費用 0 として数えています。')).toBeTruthy();
  });

  it('費用が 0 より大きい時は推計費用の列を出す', () => {
    mockUseUsage.mockReturnValue({
      data: { ...LOCAL, totals: { ...TOTALS, estimatedCostUsd: 0.0123 } },
      error: undefined,
      isLoading: false,
    });
    renderPage();
    expect(screen.getByRole('columnheader', { name: '推計費用' })).toBeTruthy();
    expect(screen.queryByText('ローカルのモデルは費用 0 として数えています。')).toBeNull();
  });

  it('行が無い時はその旨を出す', () => {
    mockUseUsage.mockReturnValue({
      data: { ...LOCAL, rows: [], totals: { ...TOTALS, calls: 0 } },
      error: undefined,
      isLoading: false,
    });
    renderPage();
    expect(screen.getByText('この期間に LLM を使った記録はありません。')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('api のエラーの時はその旨を出す', () => {
    mockUseUsage.mockReturnValue({ data: undefined, error: new Error('x'), isLoading: false });
    renderPage();
    expect(screen.getByRole('alert').textContent).toContain('使用量を読み込めませんでした。');
  });

  it('92 日を超える期間は api を呼ぶ前に止める', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('開始日'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('終了日'), { target: { value: '2026-04-03' } });
    fireEvent.click(screen.getByRole('button', { name: '表示' }));
    expect(screen.getByRole('alert').textContent).toContain('期間は 92 日以内にしてください。');
    expect(lastPeriodArg()).toBeUndefined();
  });

  it('開始が終了より後の時は api を呼ぶ前に止める', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('開始日'), { target: { value: '2026-12-07' } });
    fireEvent.change(screen.getByLabelText('終了日'), { target: { value: '2026-12-06' } });
    fireEvent.click(screen.getByRole('button', { name: '表示' }));
    expect(screen.getByRole('alert').textContent).toContain(
      '開始日は終了日より前の日にしてください。',
    );
    expect(lastPeriodArg()).toBeUndefined();
  });

  it('正しい期間ならその期間で呼ぶ', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('開始日'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('終了日'), { target: { value: '2026-04-02' } });
    fireEvent.click(screen.getByRole('button', { name: '表示' }));
    expect(lastPeriodArg()).toEqual({ from: '2026-01-01', to: '2026-04-02' });
  });
});
