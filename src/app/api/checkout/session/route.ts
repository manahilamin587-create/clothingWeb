import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getOrCreateGuestSessionId,
  GUEST_SESSION_COOKIE,
} from "@/lib/checkout-security";

/**
 * Establishes and confirms a stable HttpOnly guest session BEFORE any order
 * can commit (Task 5.2 / T11). Calling twice confirms cookie retention.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (user) {
    return NextResponse.json(
      { mode: "authenticated", sessionReady: true, confirmed: true },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const guestSession = await getOrCreateGuestSessionId();
  const response = NextResponse.json(
    {
      mode: "guest",
      sessionReady: true,
      confirmed: !guestSession.isNew,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );

  if (guestSession.isNew) {
    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");
    response.cookies.set(GUEST_SESSION_COOKIE, guestSession.sessionId, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  return response;
}
