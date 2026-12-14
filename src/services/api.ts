const RAW_API_BASE = (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '') || '';

export function resolveApiUrl(path: string): string {
  if (!RAW_API_BASE || /^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${RAW_API_BASE}${normalizedPath}`;
}

export async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
    isFormData?: boolean;
    onTokenRefresh?: () => Promise<string | null>;
  } = {}
): Promise<T> {
  const targetUrl = resolveApiUrl(url);
  const headers: Record<string, string> = {};
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (!options.isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let res = await fetch(targetUrl, {
    method: options.method || 'GET',
    credentials: 'include',
    headers,
    body: options.isFormData
      ? (options.body as BodyInit)
      : options.body !== undefined
      ? JSON.stringify(options.body)
      : undefined,
  });

  if (res.status === 401 && options.onTokenRefresh) {
    const freshToken = await options.onTokenRefresh();
    if (freshToken) {
      headers['Authorization'] = `Bearer ${freshToken}`;
      res = await fetch(targetUrl, {
        method: options.method || 'GET',
        credentials: 'include',
        headers,
        body: options.isFormData
          ? (options.body as BodyInit)
          : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
      });
    }
  }

  if (!res.ok) {
    let errorMsg = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error) errorMsg = errBody.error;
    } catch {
      // ignore json parse failure
    }
    throw new Error(errorMsg);
  }

  return (await res.json()) as T;
}

export async function apiDownloadBlob(
  url: string,
  options: { method?: string; body?: unknown; token?: string | null }
): Promise<{ blob: Blob; filename: string }> {
  const headers: Record<string, string> = {};
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(resolveApiUrl(url), {
    method: options.method || 'GET',
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    let errMsg = `Download failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] || 'resume_export';
  const blob = await res.blob();
  return { blob, filename };
}
