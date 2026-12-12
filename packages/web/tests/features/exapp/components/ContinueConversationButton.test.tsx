import { fireEvent, render, waitFor } from '@testing-library/react';
import { InvokeExAppHistory, InvokeExAppResponse } from 'genai-web';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContinueConversationButton } from '../../../../src/features/exapp/components/ContinueConversationButton.tsx';

vi.mock('../../../../src/features/exapp/stores/useExAppInvokeStore.ts');
vi.mock('../../../../src/features/exapp/hooks/useExAppInvokedHistories.ts');
const { mockFetchExAppHistory } = vi.hoisted(() => ({ mockFetchExAppHistory: vi.fn() }));
vi.mock('../../../../src/features/exapp/hooks/useFetchInvokedExAppHistory.ts', () => ({
  useFetchExAppHistory: () => ({ fetchExAppHistory: mockFetchExAppHistory }),
}));
vi.mock('react-router', () => ({
  useParams: () => ({ teamId: 'team1', exAppId: 'app1' }),
}));

describe('ContinueConversationButton', () => {
  const createMockExAppResponse = (
    overrides?: Partial<InvokeExAppResponse>,
  ): InvokeExAppResponse => ({
    outputs: 'テスト出力結果',
    artifacts: [],
    timestamps: {
      processingStartedAt: '2025-01-01T00:00:00Z',
      processingEndedAt: '2025-01-01T00:00:01Z',
    },
    ...overrides,
  });

  const createMockHistory = (overrides?: Partial<InvokeExAppHistory>): InvokeExAppHistory =>
    ({
      status: 'COMPLETED',
      teamId: 'team1',
      exAppId: 'app1',
      ...overrides,
    }) as InvokeExAppHistory;

  const defaultStoreValue = {
    exAppResponse: null,
    setExAppResponse: vi.fn(),
    requestLoading: false,
    setRequestLoading: vi.fn(),
    error: null,
    setError: vi.fn(),
    shouldReset: false,
    setShouldReset: vi.fn(),
    clear: vi.fn(),
  };

  const mockUseExAppInvokeStore = vi.fn();
  const mockUseExAppInvokedHistories = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    sessionStorage.clear();

    mockUseExAppInvokeStore.mockReturnValue(defaultStoreValue);
    mockUseExAppInvokedHistories.mockReturnValue({ latestHistory: undefined });

    const storeModule = await import(
      '../../../../src/features/exapp/stores/useExAppInvokeStore.ts'
    );
    vi.mocked(storeModule.useExAppInvokeStore).mockImplementation(mockUseExAppInvokeStore);

    const historiesModule = await import(
      '../../../../src/features/exapp/hooks/useExAppInvokedHistories.ts'
    );
    vi.mocked(historiesModule.useExAppInvokedHistories).mockImplementation(
      mockUseExAppInvokedHistories,
    );
  });

  it('renders nothing when exAppResponse is null', () => {
    const { container } = render(<ContinueConversationButton />);

    expect(container.innerHTML).toBe('');
  });

  it('renders nothing when latestHistory status is not COMPLETED', () => {
    mockUseExAppInvokeStore.mockReturnValue({
      ...defaultStoreValue,
      exAppResponse: createMockExAppResponse(),
    });
    mockUseExAppInvokedHistories.mockReturnValue({
      latestHistory: createMockHistory({ status: 'IN_PROGRESS' }),
    });

    const { container } = render(<ContinueConversationButton />);

    expect(container.innerHTML).toBe('');
  });

  it('renders button when exAppResponse exists and latestHistory is COMPLETED', () => {
    mockUseExAppInvokeStore.mockReturnValue({
      ...defaultStoreValue,
      exAppResponse: createMockExAppResponse(),
    });
    mockUseExAppInvokedHistories.mockReturnValue({
      latestHistory: createMockHistory({ status: 'COMPLETED' }),
    });

    const { getByText } = render(<ContinueConversationButton />);

    const button = getByText('会話を続ける');
    expect(button).toBeDefined();
    expect(button.tagName).toEqual('BUTTON');
  });

  it('fetches the detail once for an offloaded row, and hands off its inputs', async () => {
    mockUseExAppInvokeStore.mockReturnValue({
      ...defaultStoreValue,
      exAppResponse: createMockExAppResponse(),
    });
    const offloaded = createMockHistory({
      inputs: {},
      inputsOffloaded: true,
      outputs: '前の出力',
      createdDate: '1735689600000',
    });
    mockUseExAppInvokedHistories.mockReturnValue({ latestHistory: offloaded });
    // 詳細 API は入力を戻し、inputsOffloaded を付けない。
    mockFetchExAppHistory.mockResolvedValue({
      ...offloaded,
      inputs: { input1: '大きな入力' },
      inputsOffloaded: undefined,
    });

    const { getByRole } = render(<ContinueConversationButton />);
    fireEvent.click(getByRole('button', { name: '会話を続ける' }));

    await waitFor(() => {
      expect(sessionStorage.getItem('exAppConversationHandoff')).not.toBeNull();
    });
    expect(mockFetchExAppHistory).toHaveBeenCalledTimes(1);
    expect(mockFetchExAppHistory).toHaveBeenCalledWith(offloaded);
    const saved = JSON.parse(sessionStorage.getItem('exAppConversationHandoff') ?? '{}');
    expect(saved.inputs).toEqual({ input1: '大きな入力' });
    expect(saved.outputs).toEqual('前の出力');
  });

  it('does not call the detail API for a row without inputsOffloaded', async () => {
    mockUseExAppInvokeStore.mockReturnValue({
      ...defaultStoreValue,
      exAppResponse: createMockExAppResponse(),
    });
    mockUseExAppInvokedHistories.mockReturnValue({
      latestHistory: createMockHistory({ inputs: { input1: '小さな入力' } }),
    });

    const { getByRole } = render(<ContinueConversationButton />);
    fireEvent.click(getByRole('button', { name: '会話を続ける' }));

    await waitFor(() => {
      expect(sessionStorage.getItem('exAppConversationHandoff')).not.toBeNull();
    });
    expect(mockFetchExAppHistory).not.toHaveBeenCalled();
    const saved = JSON.parse(sessionStorage.getItem('exAppConversationHandoff') ?? '{}');
    expect(saved.inputs).toEqual({ input1: '小さな入力' });
  });
});
