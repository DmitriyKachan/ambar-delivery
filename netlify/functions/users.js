// Retired portfolio endpoint. No data access, mutation, or cross-origin access.
export async function handler() {
  return { statusCode: 410, headers: { "Cache-Control": "no-store" }, body: "" };
}
