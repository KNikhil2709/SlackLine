import type { CreateTripInput, CreateTripResult, TripView } from "./types";

// Production: VITE_API_URL=<ApiUrl>. Local dev: leave it unset and set API_PROXY_TARGET,
// then calls go to /api/... and Vite forwards them (see vite.config.ts).
const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? "/api").replace(/\/$/, "");

export class ApiError extends Error {
  /** 0 means the request never reached the API (offline, blocked by CORS, wrong URL). */
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError(0, "Could not reach SlackLine.");
  }
  if (res.status === 204) return null;
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) {
    const message = (body as { error?: string } | null)?.error ?? `Request failed (${res.status}).`;
    throw new ApiError(res.status, message);
  }
  return body as T;
}

export const createTrip = (input: CreateTripInput) =>
  request<CreateTripResult>("/trips", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }) as Promise<CreateTripResult>;

export const getTrip = (id: string) => request<TripView>(`/trips/${encodeURIComponent(id)}`) as Promise<TripView>;

export const cancelTrip = (id: string) => request<null>(`/trips/${encodeURIComponent(id)}`, { method: "DELETE" });
