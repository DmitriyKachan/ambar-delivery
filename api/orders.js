// Retired portfolio endpoint. No data access, mutation, or cross-origin access.
export default function retired(_request, response) {
  response.setHeader("Cache-Control", "no-store");
  return response.status(410).end();
}
