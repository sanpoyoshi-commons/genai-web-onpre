import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/oidc', () => ({
  getAccessToken: vi.fn().mockResolvedValue('dummy-token'),
}));

const fetchMock = vi.fn();

type FetcherModule = typeof import('../../src/lib/fetcher');
type CreateTeamMemberModule =
  typeof import('../../src/features/team-members/create/hooks/useCreateTeamMember');

let fetcher: FetcherModule;
let createTeamMemberModule: CreateTeamMemberModule;

const requestedUrl = (): string => String(fetchMock.mock.calls[0][0]);

describe('API paths', () => {
  beforeAll(async () => {
    vi.stubEnv('VITE_APP_TEAM_ACCESS_CONTROL_API_ENDPOINT', '/api');
    vi.stubEnv('VITE_APP_API_ENDPOINT', '/api');
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    fetcher = await import('../../src/lib/fetcher');
    createTeamMemberModule = await import(
      '../../src/features/team-members/create/hooks/useCreateTeamMember'
    );
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => new Response('{}', { status: 200 }));
  });

  it('apiPath encodes only the embedded values', () => {
    const { apiPath } = fetcher;

    expect(apiPath`teams/${'a/b?c#d'}/users`).toBe('teams/a%2Fb%3Fc%23d/users');
    expect(apiPath`teams/${'00000000-0000-0000-0000-000000000000'}`).toBe(
      'teams/00000000-0000-0000-0000-000000000000',
    );
    expect(apiPath`teams?exclusiveStartKey=${'a+b/c'}`).toBe('teams?exclusiveStartKey=a%2Bb%2Fc');
  });

  it('keeps a team member request on the team users endpoint even if the route param holds a path', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter>{children}</MemoryRouter>
    );
    const { result } = renderHook(() => createTeamMemberModule.useCreateTeamMember(), { wrapper });

    await result.current.createTeamMember('team-1/../../other?', {
      email: 'user@example.test',
      isAdmin: false,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(new URL(requestedUrl()).pathname).toBe('/api/teams/team-1%2F..%2F..%2Fother%3F/users');
  });

  it.each([
    ['a .. segment', 'teams/team-1/../users'],
    ['a . segment', 'teams/./users'],
    ['an encoded .. segment', 'teams/%2e%2E/users'],
    ['a fragment', 'teams/team-1#x'],
    ['a backslash', 'teams\\..\\users'],
  ])('refuses to send a path with %s', async (_name, path) => {
    await expect(fetcher.teamApi.get(path)).rejects.toThrow('Invalid API path');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('still sends ordinary paths with a query and the bearer token', async () => {
    await fetcher.teamApi.get('exapps/history?teamId=t1&exAppId=a1');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(requestedUrl());
    expect(url.pathname).toBe('/api/exapps/history');
    expect(url.searchParams.get('teamId')).toBe('t1');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer dummy-token');
  });
});
