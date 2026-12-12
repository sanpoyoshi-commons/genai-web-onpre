/** api が一度に返す期間の上限（両端を含む日数）。 */
export const MAX_PERIOD_DAYS = 92;

/** 既定の期間の日数（今日を含む）。 */
export const DEFAULT_PERIOD_DAYS = 30;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number): string => String(n).padStart(2, '0');

/** ブラウザの日付で YYYY-MM-DD にする。 */
export const toLocalDateString = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** 既定の期間：今日までの 30 日（ブラウザの日付で計算する）。 */
export const defaultPeriod = (today: Date = new Date()): { from: string; to: string } => {
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  from.setDate(from.getDate() - (DEFAULT_PERIOD_DAYS - 1));
  return { from: toLocalDateString(from), to: toLocalDateString(today) };
};

/** YYYY-MM-DD を日の通し番号（UTC の 0 時からの日数）にする。読めない日付は undefined。 */
const toDayNumber = (s: string): number | undefined => {
  const m = DATE_PATTERN.exec(s);
  if (!m) {
    return undefined;
  }
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  // 2026-02-30 のような存在しない日を弾く
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) {
    return undefined;
  }
  return t / 86_400_000;
};

/** 期間を確かめる。問題が無ければ undefined、あれば画面に出す文を返す。 */
export const validatePeriod = (from: string, to: string): string | undefined => {
  const f = toDayNumber(from);
  const t = toDayNumber(to);
  if (f === undefined || t === undefined) {
    return '開始日と終了日を正しい日付で入力してください。';
  }
  if (f > t) {
    return '開始日は終了日より前の日にしてください。';
  }
  if (t - f + 1 > MAX_PERIOD_DAYS) {
    return `期間は ${MAX_PERIOD_DAYS} 日以内にしてください。`;
  }
  return undefined;
};
