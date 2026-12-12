import { act, renderHook } from '@testing-library/react';
import type { LlmUsage } from 'genai-web';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockPredictStream, mockCreateMessages } = vi.hoisted(() => ({
  mockPredictStream: vi.fn(),
  mockCreateMessages: vi.fn(),
}));

vi.mock('@/lib/chatApi', () => ({
  predictStream: mockPredictStream,
  createMessages: mockCreateMessages,
  createChat: vi.fn().mockResolvedValue({
    chat: {
      chatId: 'chat-1',
      title: 'title',
      id: 'c',
      createdDate: '0',
      updatedDate: '0',
      usecase: '/chat',
    },
  }),
  predictTitle: vi.fn().mockResolvedValue('title'),
}));

vi.mock('@/lib/fileApi', () => ({ getS3Uri: (s: string) => s }));

vi.mock('@/models', () => ({
  MODELS: { modelIds: ['test-model'] },
  findModelByModelId: () => ({ type: 'ollama', modelId: 'test-model' }),
}));

vi.mock('@/prompts', () => ({
  getPrompter: () => ({
    systemContext: () => 'system',
    setTitlePrompt: () => 'title prompt',
  }),
}));

vi.mock('@/hooks/useChatApi', () => ({
  useChatApi: () => ({
    listMessages: () => ({ data: undefined, isLoading: false }),
    findChatById: () => ({ data: undefined, isLoading: false }),
  }),
}));

vi.mock('@/hooks/useChatList', () => ({
  useChatList: () => ({ mutate: vi.fn() }),
}));

import { useResponseUsageStore } from '../../../src/features/usage/stores/useResponseUsageStore';
import { useChat } from '../../../src/hooks/useChat';

const USAGE: LlmUsage = {
  model: 'gemma4:e2b',
  promptTokens: 45,
  completionTokens: 2,
  latencyMs: 546,
  estimatedCostUsd: 0,
};

/** api のストリーム（JSONL）を 1 回分返す。 */
const streamOf = (...lines: object[]) =>
  (async function* () {
    yield lines.map((l) => JSON.stringify(l)).join('\n');
  })();

const CHAT_KEY = '/chat-key-test';

const lastAssistant = (messages: { role: string; messageId?: string; content: string }[]) =>
  messages[messages.length - 1];

describe('useChat と応答ごとの使用量', () => {
  beforeEach(() => {
    mockPredictStream.mockReset();
    mockCreateMessages.mockReset();
    mockCreateMessages.mockImplementation(async (_chatId: string, req: { messages: object[] }) => ({
      messages: req.messages.map((m) => ({ ...m, createdDate: '1' })),
    }));
  });

  it('最後の行の使用量を応答の messageId で覚え、本文は変えない', async () => {
    mockPredictStream.mockReturnValueOnce(
      streamOf({ text: 'こんにちは' }, { text: '', usage: USAGE }),
    );
    const { result } = renderHook(() => useChat(CHAT_KEY));
    act(() => result.current.clear());

    await act(async () => {
      await result.current.postChat('hi');
    });

    const assistant = lastAssistant(result.current.messages);
    expect(assistant.content).toBe('こんにちは');
    expect(assistant.messageId).toBeTruthy();
    expect(useResponseUsageStore.getState().usages[CHAT_KEY]?.[assistant.messageId!]).toEqual(
      USAGE,
    );
  });

  it('記録するメッセージ（createMessages の引数）に使用量が混ざらない', async () => {
    mockPredictStream.mockReturnValueOnce(
      streamOf(
        { text: 'こんにちは' },
        { text: '', usage: { ...USAGE, budgetWarning: { scope: 'daily', ratio: 0.8 } } },
      ),
    );
    const { result } = renderHook(() => useChat(CHAT_KEY));
    act(() => result.current.clear());

    await act(async () => {
      await result.current.postChat('hi');
    });

    expect(mockCreateMessages).toHaveBeenCalledTimes(1);
    const sent = JSON.stringify(mockCreateMessages.mock.calls[0][1]);
    expect(sent).not.toContain('usage');
    expect(sent).not.toContain('promptTokens');
    expect(sent).not.toContain('budgetWarning');
    for (const m of result.current.rawMessages) {
      expect(m).not.toHaveProperty('usage');
    }
  });

  it('使用量の行が来なかった応答には何も覚えない', async () => {
    mockPredictStream.mockReturnValueOnce(streamOf({ text: '途中で', stopReason: 'error' }));
    const { result } = renderHook(() => useChat(CHAT_KEY));
    act(() => result.current.clear());

    await act(async () => {
      await result.current.postChat('hi');
    });

    expect(useResponseUsageStore.getState().usages[CHAT_KEY] ?? {}).toEqual({});
  });

  it('再生成で前の使用量を消し、新しい応答に使用量が無ければ何も残さない', async () => {
    mockPredictStream
      .mockReturnValueOnce(streamOf({ text: '一回目' }, { text: '', usage: USAGE }))
      .mockReturnValueOnce(streamOf({ text: '二回目', stopReason: 'error' }));
    const { result } = renderHook(() => useChat(CHAT_KEY));
    act(() => result.current.clear());

    await act(async () => {
      await result.current.postChat('hi');
    });
    const messageId = lastAssistant(result.current.messages).messageId!;
    expect(useResponseUsageStore.getState().usages[CHAT_KEY]?.[messageId]).toEqual(USAGE);

    await act(async () => {
      await result.current.retryGeneration();
    });

    expect(lastAssistant(result.current.messages).messageId).toBe(messageId);
    expect(useResponseUsageStore.getState().usages[CHAT_KEY]?.[messageId]).toBeUndefined();
  });

  it('再生成で使用量が来れば新しい値に置き換わる', async () => {
    const second: LlmUsage = { ...USAGE, completionTokens: 99, latencyMs: 1200 };
    mockPredictStream
      .mockReturnValueOnce(streamOf({ text: '一回目' }, { text: '', usage: USAGE }))
      .mockReturnValueOnce(streamOf({ text: '二回目' }, { text: '', usage: second }));
    const { result } = renderHook(() => useChat(CHAT_KEY));
    act(() => result.current.clear());

    await act(async () => {
      await result.current.postChat('hi');
    });
    await act(async () => {
      await result.current.retryGeneration();
    });

    const messageId = lastAssistant(result.current.messages).messageId!;
    expect(useResponseUsageStore.getState().usages[CHAT_KEY]?.[messageId]).toEqual(second);
  });

  it('リセット（clear）でその画面の使用量をすべて消す', async () => {
    mockPredictStream.mockReturnValueOnce(
      streamOf({ text: 'こんにちは' }, { text: '', usage: USAGE }),
    );
    const { result } = renderHook(() => useChat(CHAT_KEY));
    act(() => result.current.clear());

    await act(async () => {
      await result.current.postChat('hi');
    });
    expect(Object.keys(useResponseUsageStore.getState().usages[CHAT_KEY] ?? {})).toHaveLength(1);

    act(() => result.current.clear());

    expect(useResponseUsageStore.getState().usages[CHAT_KEY]).toBeUndefined();
  });
});
