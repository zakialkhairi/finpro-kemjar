import { NextResponse } from "next/server";
import { clearSessionCookies } from "@/lib/auth";

/**
 * Terminates the active session by clearing authentication cookies.
 *
 * @returns JSON confirmation response (`200`) with expired session cookies.
 */
export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: "Logout berhasil.",
  });

  clearSessionCookies(response);
  return response;
}
