export type ApiSuccess<T> = { data: T; requestId: string };
export type ApiFailure = { code: string; message: string; fieldErrors?: Record<string, string[]>; requestId: string };

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

  const payload = (await response.json().catch(() => null)) as ApiSuccess<T> | ApiFailure | null;
  if (!response.ok || !payload || "code" in payload) {
    const err = payload && "code" in payload ? payload : null;
    throw new ApiClientError(
      err?.code ?? "REQUEST_FAILED",
      err?.message ?? "Request failed.",
      response.status,
      err?.fieldErrors,
    );
  }
  return payload.data;
}
