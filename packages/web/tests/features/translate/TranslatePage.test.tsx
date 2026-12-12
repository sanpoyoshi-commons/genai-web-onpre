import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockPostChat = vi.fn();
const mockClear = vi.fn();

vi.mock('@/hooks/useChat', () => ({
  useChat: () => ({
    loading: false,
    messages: [],
    postChat: mockPostChat,
    clear: mockClear,
    getModelId: () => 'model-1',
    setModelId: vi.fn(),
  }),
}));
vi.mock('@/models', () => ({
  MODELS: { modelIds: ['model-1'] },
}));
vi.mock('@/hooks/usePrompter', () => ({
  usePrompter: () => ({
    prompter: {
      translatePrompt: ({ sentence }: { sentence: string }) => `translate:${sentence}`,
    },
  }),
}));
vi.mock('@/features/translate/components/TranslateForm', () => ({ TranslateForm: () => null }));
vi.mock('@/features/translate/components/TranslateHeader', () => ({ TranslateHeader: () => null }));
vi.mock('@/hooks/useTyping', () => ({ useTyping: () => ({ typingTextOutput: '' }) }));
vi.mock('@/hooks/useLiveStatusMessage', () => ({
  useLiveStatusMessage: () => ({ liveStatusMessage: '' }),
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));

import { useTranslateStore } from '../../../src/features/translate/stores/useTranslateStore';
import { TranslatePage } from '../../../src/features/translate/TranslatePage';

const QUERY_URL =
  '/translate?sentence=from-link&additionalContext=extra&language=%E8%8B%B1%E8%AA%9E';

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <TranslatePage />
    </MemoryRouter>,
  );

describe('TranslatePage auto translate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    localStorage.clear();
    useTranslateStore.getState().clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not send values that came only from the URL query, even when auto translate is on', async () => {
    localStorage.setItem('Auto_Translate', 'true');
    renderAt(QUERY_URL);

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(useTranslateStore.getState().sentence).toBe('from-link');
    expect(mockPostChat).not.toHaveBeenCalled();
  });

  it('sends after the user edits the sentence when auto translate is on', async () => {
    localStorage.setItem('Auto_Translate', 'true');
    renderAt(QUERY_URL);

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    await act(async () => {
      useTranslateStore.getState().setSentence('typed by user');
    });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });

    expect(mockPostChat).toHaveBeenCalledTimes(1);
    expect(mockPostChat).toHaveBeenCalledWith('translate:typed by user', { ignoreHistory: true });
  });

  it('sends typed input on a page opened without a query when auto translate is on', async () => {
    localStorage.setItem('Auto_Translate', 'true');
    renderAt('/translate');

    await act(async () => {
      useTranslateStore.getState().setSentence('hello');
    });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });

    expect(mockPostChat).toHaveBeenCalledWith('translate:hello', { ignoreHistory: true });
  });

  it('does not send anything when auto translate is off', async () => {
    renderAt(QUERY_URL);

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(mockPostChat).not.toHaveBeenCalled();
  });
});
