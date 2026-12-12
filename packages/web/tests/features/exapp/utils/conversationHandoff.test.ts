import { InvokeExAppHistory } from 'genai-web';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearConversationHandoff,
  saveConversationHandoff,
  takeConversationHandoff,
} from '../../../../src/features/exapp/utils/conversationHandoff';

const HANDOFF_KEY = 'exAppConversationHandoff';

const history = (overrides: Partial<InvokeExAppHistory> = {}): InvokeExAppHistory => ({
  teamId: 'team-1',
  teamName: 'Team 1',
  exAppId: 'app-1',
  exAppName: 'App 1',
  userId: 'user-1',
  inputs: { question: 'hello' },
  outputs: 'answer',
  createdDate: '2026-12-05T00:00:00Z',
  status: 'COMPLETED',
  progress: '',
  sessionId: 'session-1',
  ...overrides,
});

describe('conversationHandoff', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('keeps the handoff in sessionStorage, not localStorage', () => {
    saveConversationHandoff(history());

    expect(sessionStorage.getItem(HANDOFF_KEY)).not.toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('returns the history for the same team and app, and removes it', () => {
    saveConversationHandoff(history());

    expect(takeConversationHandoff('team-1', 'app-1')).toMatchObject({
      teamId: 'team-1',
      exAppId: 'app-1',
      sessionId: 'session-1',
    });
    expect(sessionStorage.getItem(HANDOFF_KEY)).toBeNull();
    expect(takeConversationHandoff('team-1', 'app-1')).toBeNull();
  });

  it('ignores and removes a history saved for another app', () => {
    saveConversationHandoff(history({ exAppId: 'app-2' }));

    expect(takeConversationHandoff('team-1', 'app-1')).toBeNull();
    expect(sessionStorage.getItem(HANDOFF_KEY)).toBeNull();
  });

  it('ignores a history saved for another team', () => {
    saveConversationHandoff(history({ teamId: 'team-2' }));

    expect(takeConversationHandoff('team-1', 'app-1')).toBeNull();
  });

  it('ignores broken or incomplete values', () => {
    sessionStorage.setItem(HANDOFF_KEY, '{not json');
    expect(takeConversationHandoff('team-1', 'app-1')).toBeNull();

    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ teamId: 'team-1', exAppId: 'app-1' }));
    expect(takeConversationHandoff('team-1', 'app-1')).toBeNull();
  });

  it('does not read a value left in localStorage by an older version, and removes it', () => {
    localStorage.setItem('history', JSON.stringify(history()));

    expect(takeConversationHandoff('team-1', 'app-1')).toBeNull();
    expect(localStorage.getItem('history')).toBeNull();
  });

  it('clears both the handoff and the older localStorage value', () => {
    saveConversationHandoff(history());
    localStorage.setItem('history', JSON.stringify(history()));

    clearConversationHandoff();

    expect(sessionStorage.getItem(HANDOFF_KEY)).toBeNull();
    expect(localStorage.getItem('history')).toBeNull();
  });
});
