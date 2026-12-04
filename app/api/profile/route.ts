import { NextRequest, NextResponse } from "next/server";
import { db, User } from "@/lib/db";

/**
 * Retrieves a user profile by query parameter `id`.
 * Intentionally vulnerable to IDOR (Insecure Direct Object Reference) for lab exercises.
 *
 * @param request - Incoming HTTP request with `id` query parameter and `session_user_id` cookie.
 * @returns JSON response containing the requested user record (`200`), or `400`/`401`/`404`/`500`.
 */
export async function GET(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get("session_user_id");
    if (!sessionCookie || !sessionCookie.value) {
      return NextResponse.json(
        {
          error:
            "Unauthorized: Sesi tidak ditemukan. Silakan login terlebih dahulu.",
        },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Parameter id wajib disertakan." },
        { status: 400 },
      );
    }

    // DELIBERATELY VULNERABLE TO IDOR (Insecure Direct Object Reference):
    // Fetches the entire profile using query parameter 'id' directly without verifying
    // if 'id' matches the logged-in session_user_id or role permissions.
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as
      | User
      | undefined;

    if (!user) {
      return NextResponse.json(
        { error: "Data pengguna tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json({ user });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
