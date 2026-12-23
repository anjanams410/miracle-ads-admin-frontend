// Browser-side API client. Everything goes through the same-origin BFF proxy.
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function message(body: unknown, status: number): string {
  const d = (body as { detail?: unknown })?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d) && d[0]?.msg) return String(d[0].msg).replace(/^Value error, /, "");
  return `Request failed (${status})`;
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api/proxy/${path.replace(/^\//, "")}`, {
    method: init.method || "GET",
    headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.href = "/login";
    throw new ApiError(401, "Session expired");
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, message(body, res.status));
  return body as T;
}

export const post = <T,>(path: string, body?: unknown) => api<T>(path, { method: "POST", body: body ?? {} });
export const del = <T,>(path: string) => api<T>(path, { method: "DELETE" });
export const put = <T,>(path: string, body: unknown) => api<T>(path, { method: "PUT", body });

/** Multipart upload (the browser sets the boundary header itself). */
export async function upload<T>(path: string, file: File): Promise<T> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`/api/proxy/${path.replace(/^\//, "")}`, { method: "POST", body: fd });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, message(body, res.status));
  return body as T;
}
