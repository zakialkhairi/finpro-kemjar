import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAuthenticatedSession } from "@/lib/auth";

/**
 * Searches the student directory by full name for authenticated administrators.
 * Escapes SQL `LIKE` wildcards and executes a parameterized query.
 *
 * @param request - Incoming HTTP request with optional `q` search query parameter.
 * @returns JSON response containing matching directory rows (`200`), or `400`/`401`/`403`/`500`.
 */
export async function GET(request: NextRequest) {
  try {
    const session = getAuthenticatedSession(request);
    if (!session) {
      return NextResponse.json(
        {
          error:
            "Unauthorized: Sesi tidak valid atau telah berakhir. Silakan login terlebih dahulu.",
        },
        { status: 401 },
      );
    }

    if (session.role !== "admin") {
      return NextResponse.json(
        {
          error:
            "Forbidden: Fitur pencarian direktori hanya dapat diakses oleh administrator.",
        },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const rawQuery = searchParams.get("q") ?? "";
    const trimmed = rawQuery.trim();

    if (trimmed.length > 100) {
      return NextResponse.json(
        { error: "Parameter pencarian maksimal 100 karakter." },
        { status: 400 },
      );
    }

    // Escape SQL LIKE wildcards so user input is treated strictly as literal text
    const escaped = trimmed.replace(/[\\%_]/g, "\\$&");
    const results = db
      .prepare(
        "SELECT full_name, nim, role FROM users WHERE full_name LIKE ? ESCAPE '\\'",
      )
      .all(`%${escaped}%`);

    return NextResponse.json({
      query: trimmed,
      results,
    });
  } catch (err) {
    console.error("Search error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 },
    );
  }
}
