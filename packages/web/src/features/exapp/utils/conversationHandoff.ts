import { InvokeExAppHistory } from 'genai-web';

/**
 * 「会話を続ける」で、実行履歴を AI アプリの入力画面へ渡すための一時保管。
 *
 * - 保管先は sessionStorage（タブ単位。ブラウザやタブを閉じると消え、ログアウトでも消す）。
 *   localStorage だと、ログアウト後や別の利用者がログインした後まで残り、次に開いた
 *   AI アプリの入力に前の会話が混ざる。
 * - 受け取る側は、開いている AI アプリ（teamId / exAppId）と一致するときだけ使い、
 *   一致しなくても読んだ時点で消す。
 */
const HANDOFF_KEY = 'exAppConversationHandoff';

// 以前の版が localStorage に残した値。読みはせず、見つけたら消すだけにする。
const LEGACY_LOCAL_STORAGE_KEY = 'history';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const saveConversationHandoff = (history: InvokeExAppHistory): void => {
  sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(history));
};

export const clearConversationHandoff = (): void => {
  sessionStorage.removeItem(HANDOFF_KEY);
  localStorage.removeItem(LEGACY_LOCAL_STORAGE_KEY);
};

/** 保管した履歴を取り出して消す。開いている AI アプリの履歴でなければ null。 */
export const takeConversationHandoff = (
  teamId: string,
  exAppId: string,
): InvokeExAppHistory | null => {
  const raw = sessionStorage.getItem(HANDOFF_KEY);
  clearConversationHandoff();
  if (!raw) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (
    !isObject(parsed) ||
    parsed.teamId !== teamId ||
    parsed.exAppId !== exAppId ||
    !isObject(parsed.inputs)
  ) {
    return null;
  }
  return parsed as InvokeExAppHistory;
};
