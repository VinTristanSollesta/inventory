const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  new URL("api/index.php", document.baseURI).pathname;

export async function apiRequest(
  resource,
  { method = "GET", body, csrfToken } = {},
) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (csrfToken) headers["X-CSRF-Token"] = csrfToken;

  const response = await fetch(
    `${API_BASE_URL}?resource=${encodeURIComponent(resource)}`,
    {
      method,
      headers,
      credentials: "include",
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
  );
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("json")) {
    throw new Error(
      `Inventory API did not return JSON (HTTP ${response.status}). Verify that api/index.php is deployed and PHP is enabled.`,
    );
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Inventory API returned invalid JSON.");
  }
  if (!response.ok) {
    throw new Error(result.error || `Request failed (${response.status})`);
  }
  return result;
}
