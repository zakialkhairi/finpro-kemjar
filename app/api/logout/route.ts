import { NextResponse } from "next/server";

/**
 * Terminates the active session by expiring authentication cookies.
 *
 * @returns JSON confirmation response (`200`) with cleared session cookies.
 */
export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: "Logout berhasil.",
  });

  response.cookies.set("session_user_id", "", {
    path: "/",
    expires: new Date(0),
  });

  response.cookies.set("session_role", "", {
    path: "/",
    expires: new Date(0),
  });

  return response;
}
