import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";

/**
 * Registers a new student account (`role = 'mahasiswa'`) with validated fields
 * and a salted scrypt password hash.
 *
 * @param request - Incoming HTTP request containing JSON registration fields.
 * @returns JSON response with the created `userId` (`200`), or `400`/`500` on validation or server failure.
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

    const { full_name, nim, username, password, secret_note } = body as Record<
      string,
      unknown
    >;

    if (
      typeof full_name !== "string" ||
      typeof nim !== "string" ||
      typeof username !== "string" ||
      typeof password !== "string"
    ) {
      return NextResponse.json(
        { error: "Nama lengkap, NIM, username, dan password wajib diisi." },
        { status: 400 },
      );
    }

    const cleanFullName = full_name.trim();
    const cleanNim = nim.trim();
    const cleanUsername = username.trim();
    const cleanSecretNote =
      typeof secret_note === "string" ? secret_note.trim() : "";

    if (cleanFullName.length < 2 || cleanFullName.length > 100) {
      return NextResponse.json(
        { error: "Nama lengkap harus terdiri dari 2 hingga 100 karakter." },
        { status: 400 },
      );
    }

    if (!/^\d{5,20}$/.test(cleanNim)) {
      return NextResponse.json(
        { error: "NIM harus terdiri dari 5 hingga 20 digit angka." },
        { status: 400 },
      );
    }

    if (!/^[a-zA-Z0-9_]{3,32}$/.test(cleanUsername)) {
      return NextResponse.json(
        {
          error:
            "Username harus 3 hingga 32 karakter dan hanya boleh berisi huruf, angka, atau underscore.",
        },
        { status: 400 },
      );
    }

    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: "Password minimal 8 karakter (maksimal 128 karakter)." },
        { status: 400 },
      );
    }

    if (cleanSecretNote.length > 500) {
      return NextResponse.json(
        { error: "Catatan rahasia maksimal 500 karakter." },
        { status: 400 },
      );
    }

    const defaultSemesterGpas = JSON.stringify({
      sem1: "3.80",
      sem2: "3.84",
      sem3: "3.86",
      sem4: "3.90",
    });

    const passwordHash = hashPassword(password);

    const insertStmt = db.prepare(`
      INSERT INTO users (username, password, full_name, nim, gpa, semester_gpas, role, secret_note)
      VALUES (?, ?, ?, ?, '3.85', ?, 'mahasiswa', ?)
    `);

    const result = insertStmt.run(
      cleanUsername,
      passwordHash,
      cleanFullName,
      cleanNim,
      defaultSemesterGpas,
      cleanSecretNote || "Tidak ada catatan rahasia.",
    );

    return NextResponse.json({
      success: true,
      message: "Akun berhasil didaftarkan.",
      userId: Number(result.lastInsertRowid),
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    if (errorMsg.includes("UNIQUE constraint failed")) {
      return NextResponse.json(
        { error: "Username sudah digunakan. Silakan gunakan username lain." },
        { status: 400 },
      );
    }
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 },
    );
  }
}
