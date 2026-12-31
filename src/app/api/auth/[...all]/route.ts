import { getAuth } from "@/auth";

// Limit the public surface to the flows the UI supports, especially user writes.
const ENDPOINTS = new Set([
  "GET /api/auth/get-session",
  "POST /api/auth/sign-up/email",
  "POST /api/auth/sign-in/email",
  "POST /api/auth/sign-out",
]);

async function handle(request: Request) {
  const path = new URL(request.url).pathname;
  if (!ENDPOINTS.has(request.method + " " + path)) {
    return new Response(null, { status: 404 });
  }
  return getAuth().handler(request);
}

export { handle as GET, handle as POST };
