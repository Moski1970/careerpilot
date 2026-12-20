import "server-only";

// Stage 0 is invite-only: testers enter a shared passcode, sent with each request.
export function checkAccess(request: Request): Response | null {
  const expected = process.env.TESTER_PASSCODE;
  if (!expected) return null; // not set locally: open
  const given = request.headers.get("x-cp-passcode") ?? "";
  if (given.trim().toLowerCase() === expected.trim().toLowerCase()) return null;
  return Response.json({ error: "Please enter the tester passcode." }, { status: 401 });
}
