import { NextRequest, NextResponse } from "next/server";
import { db, PublicUser } from "@/lib/db";
import { getAuthenticatedSession } from "@/lib/auth";

/**
 * Retrieves the authenticated user's profile while enforcing strict object ownership
 * (`id` query parameter must match the signed session user ID).
 *
 * @param request - Incoming HTTP request with optional `id` query parameter.
 * @returns JSON response containing public profile fields (`200`), or `400`/`401`/`403`/`404`/`500`.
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

    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get("id");

    let targetId = session.id;
    if (idParam !== null && idParam !== "") {
      if (!/^[1-9]\d*$/.test(idParam)) {
        return NextResponse.json(
          { error: "Parameter id tidak valid." },
          { status: 400 },
        );
      }

      const parsedId = Number(idParam);
      if (parsedId !== session.id) {
        return NextResponse.json(
          {
            error:
              "Forbidden: Akses ditolak. Anda tidak memiliki izin untuk melihat profil pengguna lain.",
          },
          { status: 403 },
        );
      }
      targetId = parsedId;
    }

    const user = db
      .prepare(
        "SELECT id, username, full_name, nim, gpa, semester_gpas, role, secret_note FROM users WHERE id = ?",
      )
      .get(targetId) as PublicUser | undefined;

    if (!user) {
      return NextResponse.json(
        { error: "Data pengguna tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json({ user });
  } catch (err) {
    console.error("Profile fetch error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 },
    );
  }
}
