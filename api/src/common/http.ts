/** The other side answered, but not with success. */
export class HttpError extends Error {
  constructor(
    readonly service: string,
    readonly status: number,
    body: string,
  ) {
    super(`${service} answered ${status}: ${body.slice(0, 300)}`);
  }

  /** The same request will be refused again: retrying cannot help. */
  get permanent(): boolean {
    return this.status >= 400 && this.status < 500 && ![401, 403, 408, 429].includes(this.status);
  }
}

export interface JsonRequest {
  service: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
}

export async function requestJson(url: string, request: JsonRequest): Promise<unknown> {
  const response = await fetch(url, {
    method: request.method ?? 'GET',
    headers: {
      accept: 'application/json',
      ...(request.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...request.headers,
    },
    body: request.body === undefined ? undefined : JSON.stringify(request.body),
    signal: AbortSignal.timeout(request.timeoutMs ?? 10_000),
  });
  const text = await response.text();
  if (!response.ok) throw new HttpError(request.service, response.status, text);
  return text === '' ? null : JSON.parse(text);
}
