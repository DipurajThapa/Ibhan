const CONNECTION_ERROR =
  "We could not reach our server. Please check your connection and try again, or message us on WhatsApp.";

/** fetch, with a failure message a person can act on. */
export function fetchOrExplain(
  url: string,
  init?: RequestInit
): Promise<Response> {
  return fetch(url, init).catch(() => {
    throw new Error(CONNECTION_ERROR);
  });
}

/** Sends a form. Throws an Error whose message can be shown to the visitor. */
export async function postJson<T>(
  url: string,
  payload: unknown,
  fallback: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE" = "POST"
): Promise<T> {
  const response = await fetchOrExplain(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => null)) as
    | (T & { ok?: boolean; error?: string })
    | null;
  if (!data) throw new Error(CONNECTION_ERROR);
  if (!response.ok || !data.ok) throw new Error(data.error || fallback);
  return data;
}
