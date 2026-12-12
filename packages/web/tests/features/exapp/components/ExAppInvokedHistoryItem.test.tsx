import { fireEvent, render, waitFor, within } from '@testing-library/react';
import { InvokeExAppHistory } from 'genai-web';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExAppInvokedHistoryItem } from '../../../../src/features/exapp/components/ExAppInvokedHistoryItem';

vi.mock('@/utils/formatDateTime', () => ({
  formatDateTime: () => '2025年1月1日 9:00',
}));

const { mockFetchExAppHistory } = vi.hoisted(() => ({ mockFetchExAppHistory: vi.fn() }));
vi.mock('../../../../src/features/exapp/hooks/useFetchInvokedExAppHistory', () => ({
  useFetchExAppHistory: () => ({ fetchExAppHistory: mockFetchExAppHistory }),
}));

const HANDOFF_KEY = 'exAppConversationHandoff';

describe('ExAppInvokedHistoryItem', () => {
  const mockOnReload = vi.fn();
  const mockOnDeleted = vi.fn();

  const mockHistory: InvokeExAppHistory = {
    teamId: 'team1',
    teamName: 'テストチーム1',
    exAppId: 'app1',
    exAppName: 'テストアプリ1',
    userId: 'user1',
    createdDate: '1735689600000', // 2025-01-01T00:00:00.000Z
    inputs: {
      input1: 'テスト用の入力内容',
    },
    outputs: 'テスト用の出力内容',
    status: 'COMPLETED',
    progress: '完了',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  const openInputsDisclosure = (getByRole: ReturnType<typeof render>['getByRole']) => {
    const details = getByRole('heading', { name: '入力内容' }).closest('details');
    if (!details) {
      throw new Error('入力内容の details が見つからない');
    }
    // open を変えると、jsdom がブラウザと同じく toggle イベントを送る。
    details.open = true;
    return details;
  };

  const offloadedHistory: InvokeExAppHistory = {
    ...mockHistory,
    inputs: {},
    inputsOffloaded: true,
  };

  const renderComponent = (
    props: Partial<React.ComponentProps<typeof ExAppInvokedHistoryItem>> = {},
  ) => {
    return render(
      <MemoryRouter>
        <ExAppInvokedHistoryItem
          history={mockHistory}
          shouldShowConversationHistory={false}
          isReloading={false}
          onReload={mockOnReload}
          onDeleted={mockOnDeleted}
          {...props}
        />
      </MemoryRouter>,
    );
  };

  it('renders history time correctly', () => {
    const { getByRole } = renderComponent();

    const heading = getByRole('heading', { level: 3 });
    expect(heading).toBeDefined();
    expect(within(heading).getByText('2025年1月1日 9:00')).toBeDefined();

    const timeElement = heading.querySelector('time');
    expect(timeElement).toBeDefined();
    expect(timeElement?.getAttribute('datetime')).toEqual('2025-01-01T00:00:00.000Z');
  });

  it('renders COMPLETED history item correctly', () => {
    const { getByText, getByRole } = renderComponent();

    const heading = getByRole('heading', { level: 3 });
    expect(within(heading).getByText('完了')).toBeDefined();

    expect(getByText('input1: テスト用の入力内容')).toBeDefined();
    expect(getByText('テスト用の出力内容')).toBeDefined();
  });

  it('renders ACCEPTED history item correctly', () => {
    const { getByText, getByRole } = renderComponent({
      history: { ...mockHistory, status: 'ACCEPTED' },
    });

    const heading = getByRole('heading', { level: 3 });
    expect(within(heading).getByText('受付済')).toBeDefined();

    const message = getByText('処理を受け付けました。しばらくお待ちください。');
    expect(message).toBeDefined();
    expect(message.tagName).toEqual('P');

    const reloadButton = getByRole('button', { name: '状態を更新' });
    expect(reloadButton).toBeDefined();
    expect(reloadButton.tagName).toEqual('BUTTON');
  });

  it('renders IN_PROGRESS history item correctly', () => {
    const { getByText, getByRole } = renderComponent({
      history: { ...mockHistory, status: 'IN_PROGRESS', progress: '処理中です。' },
    });

    const heading = getByRole('heading', { level: 3 });
    expect(within(heading).getByText('処理中')).toBeDefined();

    const message = getByText('処理中です。');
    expect(message).toBeDefined();
    expect(message.tagName).toEqual('P');

    const reloadButton = getByRole('button', { name: '状態を更新' });
    expect(reloadButton).toBeDefined();
    expect(reloadButton.tagName).toEqual('BUTTON');
  });

  it('renders ERROR history item correctly', () => {
    const { getByText, getByRole } = renderComponent({
      history: { ...mockHistory, status: 'ERROR' },
    });

    const heading = getByRole('heading', { level: 3 });
    expect(within(heading).getByText('エラー')).toBeDefined();

    const message = getByText('実行中にエラーが発生しました。再度お試しください。');
    expect(message).toBeDefined();
    expect(message.tagName).toEqual('P');
  });

  it('renders continue conversation button when shouldShowConversationHistory is true and status is not COMPLETED', () => {
    const { getByRole } = renderComponent({
      shouldShowConversationHistory: true,
    });

    const continueButton = getByRole('button', { name: '会話を続ける' });
    expect(continueButton).toBeDefined();
    expect(continueButton.tagName).toEqual('BUTTON');
  });

  it('does not render continue conversation button when shouldShowConversationHistory is true and status is not COMPLETED', () => {
    const { queryByRole } = renderComponent({
      shouldShowConversationHistory: true,
      history: { ...mockHistory, status: 'IN_PROGRESS' },
    });

    const continueButton = queryByRole('button', { name: '会話を続ける' });
    expect(continueButton).toBeNull();
  });

  it('renders delete button correctly', () => {
    const { getByRole } = renderComponent();

    const deleteButton = getByRole('button', { name: '履歴を削除' });
    expect(deleteButton).toBeDefined();
    expect(deleteButton.tagName).toEqual('BUTTON');
  });

  it('renders download buttons when artifacts exist', () => {
    const { getByText, getByRole } = renderComponent({
      history: {
        ...mockHistory,
        artifacts: [
          { s3Url: 's3://bucket/file1.png', displayName: 'file1.png' },
          { s3Url: 's3://bucket/file2.pdf', displayName: 'file2.pdf' },
        ],
      },
    });

    expect(getByText('ファイル一覧:')).toBeDefined();
    expect(getByRole('button', { name: 'file1.pngをダウンロード' })).toBeDefined();
    expect(getByRole('button', { name: 'file2.pdfをダウンロード' })).toBeDefined();
  });

  describe('when the list row has inputsOffloaded', () => {
    it('fetches the detail once when the inputs are opened, and shows its inputs', async () => {
      mockFetchExAppHistory.mockResolvedValue({
        ...mockHistory,
        inputs: { input1: '退避された大きな入力' },
      });
      const { getByRole, findByText } = renderComponent({ history: offloadedHistory });

      expect(mockFetchExAppHistory).not.toHaveBeenCalled();

      const details = openInputsDisclosure(getByRole);
      expect(await findByText('input1: 退避された大きな入力')).toBeDefined();
      expect(mockFetchExAppHistory).toHaveBeenCalledTimes(1);
      expect(mockFetchExAppHistory).toHaveBeenCalledWith(offloadedHistory);

      // 閉じて開き直しても、取り直した入力を使い、詳細 API は呼ばない。
      const toggled = () =>
        new Promise((resolve) => details.addEventListener('toggle', resolve, { once: true }));
      details.open = false;
      await toggled();
      details.open = true;
      await toggled();
      expect(mockFetchExAppHistory).toHaveBeenCalledTimes(1);
    });

    it('fetches the detail once on continue conversation, and hands off its inputs', async () => {
      mockFetchExAppHistory.mockResolvedValue({
        ...mockHistory,
        inputs: { input1: '退避された大きな入力' },
      });
      const { getByRole } = renderComponent({
        history: offloadedHistory,
        shouldShowConversationHistory: true,
      });

      fireEvent.click(getByRole('button', { name: '会話を続ける' }));

      await waitFor(() => {
        expect(sessionStorage.getItem(HANDOFF_KEY)).not.toBeNull();
      });
      expect(mockFetchExAppHistory).toHaveBeenCalledTimes(1);
      const saved = JSON.parse(sessionStorage.getItem(HANDOFF_KEY) ?? '{}');
      expect(saved.inputs).toEqual({ input1: '退避された大きな入力' });
      expect(saved.outputs).toEqual('テスト用の出力内容');
    });

    it('shows an error with a retry button when the detail cannot be loaded', async () => {
      mockFetchExAppHistory.mockRejectedValueOnce(new Error('network'));
      mockFetchExAppHistory.mockResolvedValueOnce({
        ...mockHistory,
        inputs: { input1: '退避された大きな入力' },
      });
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const { getByRole, findByText } = renderComponent({ history: offloadedHistory });

      openInputsDisclosure(getByRole);
      expect(await findByText('入力内容を読み込めませんでした。')).toBeDefined();

      // 履歴の行（外側の details）は閉じたままで、中身はアクセシビリティツリーに出ないため、文言で探す。
      const retryButton = (await findByText('再読み込み')).closest('button');
      if (!retryButton) {
        throw new Error('再読み込みボタンが見つからない');
      }
      fireEvent.click(retryButton);
      expect(await findByText('input1: 退避された大きな入力')).toBeDefined();
      expect(mockFetchExAppHistory).toHaveBeenCalledTimes(2);
    });

    it('stays on the page and does not hand off empty inputs when the detail cannot be loaded', async () => {
      mockFetchExAppHistory.mockResolvedValue(null);
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const { getByRole, findByRole } = renderComponent({
        history: offloadedHistory,
        shouldShowConversationHistory: true,
      });

      fireEvent.click(getByRole('button', { name: '会話を続ける' }));

      const alert = await findByRole('alert');
      expect(alert.textContent).toContain('会話を続けられませんでした');
      expect(sessionStorage.getItem(HANDOFF_KEY)).toBeNull();
    });
  });

  describe('when the list row does not have inputsOffloaded', () => {
    it('does not call the detail API when the inputs are opened', async () => {
      const { getByRole, getByText } = renderComponent();

      const details = openInputsDisclosure(getByRole);
      await new Promise((resolve) => details.addEventListener('toggle', resolve, { once: true }));

      expect(getByText('input1: テスト用の入力内容')).toBeDefined();
      expect(mockFetchExAppHistory).not.toHaveBeenCalled();
    });

    it('does not call the detail API on continue conversation, and hands off the row as is', async () => {
      const { getByRole } = renderComponent({ shouldShowConversationHistory: true });

      fireEvent.click(getByRole('button', { name: '会話を続ける' }));

      await waitFor(() => {
        expect(sessionStorage.getItem(HANDOFF_KEY)).not.toBeNull();
      });
      expect(mockFetchExAppHistory).not.toHaveBeenCalled();
      const saved = JSON.parse(sessionStorage.getItem(HANDOFF_KEY) ?? '{}');
      expect(saved.inputs).toEqual({ input1: 'テスト用の入力内容' });
    });
  });
});
