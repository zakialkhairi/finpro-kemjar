import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * Searches the user directory by full name.
 * Intentionally vulnerable to UNION-based and error-based SQL injection for lab exercises.
 *
 * @param request - Incoming HTTP request with optional `q` search query parameter.
 * @returns JSON response containing matching rows (`200`), or raw SQLite error details (`500`).
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? "";

    // DELIBERATELY VULNERABLE TO UNION SELECT SQL INJECTION:
    // Raw string interpolation inside LIKE clause with exactly 3 columns (full_name, nim, role)
    const query = `SELECT full_name, nim, role FROM users WHERE full_name LIKE '%${q}%'`;

    const results = db.prepare(query).all();

    return NextResponse.json({
      query: q,
      results,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
