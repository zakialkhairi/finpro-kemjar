import { NextRequest, NextResponse } from "next/server";
import { db, User } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";

// Dummy hash used to keep response timing uniform when username does not exist
const DUMMY_PASSWORD_HASH = hashPassword("invalid_timing_guard_placeholder");

/**
 * Authenticates a user with parameterized SQL lookup and scrypt verification,
 * then issues an `httpOnly` HMAC-signed session cookie.
 *
 * @param request - Incoming HTTP request containing JSON `{ username, password }`.
 * @returns JSON response with user metadata (`200`), or an error response (`400`/`401`/`500`).
 */
export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan tidak valid." },
        { status: 400 },
      );
    }

    if (typeof body !== "object" || body === null) {
      return NextResponse.json(
        { error: "Format permintaan tidak valid." },
        { status: 400 },
      );
    }

    const { username, password } = body as Record<string, unknown>;
    if (typeof username !== "string" || typeof password !== "string") {
      return NextResponse.json(
        { error: "Username dan password harus berupa teks." },
        { status: 400 },
      );
    }

    const cleanUsername = username.trim();
    if (
      cleanUsername.length === 0 ||
      cleanUsername.length > 64 ||
      password.length === 0 ||
      password.length > 128
    ) {
      return NextResponse.json(
        { error: "Username atau password tidak valid." },
        { status: 400 },
      );
    }

    const user = db
      .prepare(
        "SELECT id, username, password, full_name, role FROM users WHERE username = ?",
      )
      .get(cleanUsername) as
      | Pick<User, "id" | "username" | "password" | "full_name" | "role">
      | undefined;

    const passwordValid = verifyPassword(
      password,
      user?.password ?? DUMMY_PASSWORD_HASH,
    );

    if (!user || !passwordValid) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 },
      );
    }

    const response = NextResponse.json({
      success: true,
      message: "Login berhasil.",
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
      },
    });

    setSessionCookie(response, user.id, user.role);
    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 },
    );
  }
}
