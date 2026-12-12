import { getAccessToken } from '@/lib/oidc';

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(status: number, data: unknown) {
    super(`Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

interface ApiResponse<T> {
  data: T;
  status: number;
}

interface RequestOptions {
  params?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
}

/**
 * API のパスに値を埋めるときに使うタグ。埋めた値だけを encodeURIComponent する
 * （例 apiPath`teams/${teamId}/users`）。値は URL の経路パラメータなど利用者が書き換えられる
 * ところから来るため、値の中の `/`・`?`・`#` で行き先の API が変わらないようにする。
 */
// 値の型は、テンプレート文字列に直接埋めていたときと同じく null／undefined も受け、文字列にしてから encode する。
export const apiPath = (
  strings: TemplateStringsArray,
  ...values: (string | number | boolean | null | undefined)[]
): string =>
  strings.reduce(
    (path, part, index) =>
      path + part + (index < values.length ? encodeURIComponent(String(values[index])) : ''),
    '',
  );

// URL の解決（new URL）は `.`・`..` の段を畳み、`\` を `/` として扱う。`%2e` も `.` とみなされる。
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

/** パスが `.`・`..` の段や `#`・`\` を含むなら、送る前に止める（Bearer token を別の行き先へ付けない）。 */
const assertSafeApiPath = (path: string): void => {
  const pathPart = path.split('?')[0];
  if (path.includes('#') || pathPart.includes('\\')) {
    throw new Error(`Invalid API path: ${path}`);
  }
  if (pathPart.split('/').some((segment) => DOT_SEGMENT.test(segment))) {
    throw new Error(`Invalid API path: ${path}`);
  }
};

const buildUrl = (base: string, path: string, params?: RequestOptions['params']): string => {
  assertSafeApiPath(path);
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  // base が相対（例 `/api`）でも絶対 URL に解決する（nginx 同一オリジン配信）。
  // base が絶対 URL の場合は第 2 引数は無視される。
  const url = new URL(`${normalizedBase}${normalizedPath}`, window.location.origin);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
};

const parseResponseBody = async <T>(res: Response): Promise<T> => {
  const text = await res.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as T;
  }
};

const getAuthHeaders = async (hasBody: boolean): Promise<Record<string, string>> => {
  const token = await getAccessToken();
  const headers: Record<string, string> = {};
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
};

const createApiClient = (baseURL: string) => {
  const request = async <T>(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<ApiResponse<T>> => {
    const url = buildUrl(baseURL, path, options?.params);
    const authHeaders = await getAuthHeaders(body !== undefined);

    const res = await fetch(url, {
      method,
      headers: { ...authHeaders, ...options?.headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const errorData = await parseResponseBody<unknown>(res);
      throw new ApiError(res.status, errorData);
    }

    const data = await parseResponseBody<T>(res);
    return { data, status: res.status };
  };

  return {
    get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
    post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>('POST', path, body, options),
    put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>('PUT', path, body, options),
    delete: <T>(path: string, options?: RequestOptions) =>
      request<T>('DELETE', path, undefined, options),
  };
};

export const teamApi = createApiClient(import.meta.env.VITE_APP_TEAM_ACCESS_CONTROL_API_ENDPOINT);

export const genUApi = createApiClient(import.meta.env.VITE_APP_API_ENDPOINT);

export const teamApiFetcher = <T>(url: string): Promise<T> =>
  teamApi.get<T>(url).then((res) => res.data);

export const genUApiFetcher = <T>(url: string): Promise<T> =>
  genUApi.get<T>(url).then((res) => res.data);

export const uploadToSignedUrl = async (
  url: string,
  data: File | Blob,
  contentType: string,
): Promise<Response> => {
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: data,
  });
  if (!res.ok) {
    throw new ApiError(res.status, undefined);
  }
  return res;
};
