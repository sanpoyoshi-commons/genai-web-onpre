import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/useFiles', () => ({
  useFiles: () => ({ getFileDownloadSignedUrl: vi.fn() }),
}));

import { ChatMessage } from '../../../src/features/chat/components/ChatMessage';
import { useResponseUsageStore } from '../../../src/features/usage/stores/useResponseUsageStore';

const USAGE_TEXT = '入力 45・出力 2 トークン／0.5 秒／gemma4:e2b';

const renderMessage = (loading: boolean) =>
  render(
    <MemoryRouter initialEntries={['/chat']}>
      <ChatMessage
        chatContent={{ role: 'assistant', content: 'こんにちは', messageId: 'm1' }}
        loading={loading}
      />
    </MemoryRouter>,
  );

describe('ChatMessage の使用量の行', () => {
  afterEach(() => {
    act(() => useResponseUsageStore.getState().clearUsages('/chat'));
  });

  const put = () =>
    act(() =>
      useResponseUsageStore.getState().setUsage('/chat', 'm1', {
        model: 'gemma4:e2b',
        promptTokens: 45,
        completionTokens: 2,
        latencyMs: 546,
        estimatedCostUsd: 0,
      }),
    );

  it('生成が終わった応答の下に出す', () => {
    put();
    renderMessage(false);
    expect(screen.getByText(USAGE_TEXT)).toBeTruthy();
  });

  it('生成中は出さない', () => {
    put();
    renderMessage(true);
    expect(screen.queryByText(USAGE_TEXT)).toBeNull();
  });
});
