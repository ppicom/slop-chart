import { QueryClient } from "@tanstack/react-query";

export const queries = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 8000, refetchOnWindowFocus: true } },
});

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch("/api" + url, {
    method,
    headers: {
      "x-slop-chart": "1",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: JSON.stringify(body),
  });
  const result = await res.json().catch(() => null);
  if (!res.ok || result === null) {
    if (res.status === 401 && !url.startsWith("/auth/"))
      void queries.invalidateQueries({ queryKey: ["session"] });
    throw new ApiError(
      result?.message || "Can't reach Slop Chart. Please try again.",
      res.status,
      result?.code,
    );
  }
  return result;
}

export const messageFor = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : "Something went wrong. Check your connection and try again.";
