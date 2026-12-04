import crypto from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/** Cookie name used to store the signed session token. */
export const SESSION_COOKIE_NAME = "kj25_session";

const SESSION_TTL_SECONDS = 60 * 60 * 24;

/** Decoded payload embedded inside a signed session token. */
export interface SessionPayload {
  userId: number;
  role: string;
  exp: number;
}

declare global {
  var __kj25_session_secret: string | undefined;
}

/**
 * Resolves the HMAC signing secret from `SESSION_SECRET` or SQLite fallback storage.
 *
 * @returns Signing secret used for HMAC-SHA256 session tokens.
 */
function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) {
    return process.env.SESSION_SECRET;
  }
  if (globalThis.__kj25_session_secret) {
    return globalThis.__kj25_session_secret;
  }

  // Persist a generated secret in SQLite so signed cookies survive Next.js worker reloads
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const row = db
    .prepare("SELECT value FROM app_config WHERE key = ?")
    .get("session_secret") as { value: string } | undefined;

  if (row?.value) {
    globalThis.__kj25_session_secret = row.value;
    return row.value;
  }

  const generated = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT OR IGNORE INTO app_config (key, value) VALUES (?, ?)").run(
    "session_secret",
    generated,
  );

  const stored = db
    .prepare("SELECT value FROM app_config WHERE key = ?")
    .get("session_secret") as { value: string } | undefined;

  const secret = stored?.value ?? generated;
  globalThis.__kj25_session_secret = secret;
  return secret;
}

/**
 * Generates an HMAC-SHA256 signed session token for an authenticated user.
 *
 * @param userId - Authenticated user's database ID.
 * @param role - Role assigned to the user (`admin` or `mahasiswa`).
 * @returns Signed token formatted as `<base64urlPayload>.<base64urlSignature>`.
 */
export function signSessionToken(userId: number, role: string): string {
  const payload: SessionPayload = {
    userId,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${signature}`;
}

/**
 * Validates a signed session token's signature, structure, and expiration timestamp.
 *
 * @param token - Raw cookie token value to verify.
 * @returns Verified {@link SessionPayload} if valid and unexpired; otherwise `null`.
 */
export function verifySessionToken(token: string): SessionPayload | null {
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) {
    return null;
  }
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) {
    return null;
  }

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest();

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, "base64url");
  } catch {
    return null;
  }

  if (providedSig.length !== expectedSig.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as Partial<SessionPayload>;

    if (
      typeof parsed.userId !== "number" ||
      !Number.isInteger(parsed.userId) ||
      parsed.userId <= 0 ||
      typeof parsed.role !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return {
      userId: parsed.userId,
      role: parsed.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

/**
 * Extracts and verifies the authenticated user from the incoming request cookie,
 * re-checking user existence and current role against the database.
 *
 * @param request - Incoming Next.js request object.
 * @returns Verified user identity `{ id, role }` or `null` if unauthenticated.
 */
export function getAuthenticatedSession(
  request: NextRequest,
): { id: number; role: string } | null {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return null;
  }

  const user = db
    .prepare("SELECT id, role FROM users WHERE id = ?")
    .get(payload.userId) as { id: number; role: string } | undefined;

  if (!user) {
    return null;
  }

  return user;
}

/**
 * Attaches an `httpOnly`, HMAC-signed session cookie to an outgoing response.
 *
 * @param response - Next.js response object to mutate.
 * @param userId - Authenticated user's database ID.
 * @param role - Authenticated user's role.
 * @returns Nothing.
 */
export function setSessionCookie(
  response: NextResponse,
  userId: number,
  role: string,
): void {
  const token = signSessionToken(userId, role);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SECONDS,
  });
  clearLegacyCookies(response);
}

/**
 * Clears active and legacy authentication cookies on an outgoing response.
 *
 * @param response - Next.js response object to mutate.
 * @returns Nothing.
 */
export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(0),
  });
  clearLegacyCookies(response);
}

function clearLegacyCookies(response: NextResponse): void {
  for (const name of ["session_user_id", "session_role"]) {
    response.cookies.set(name, "", {
      path: "/",
      expires: new Date(0),
    });
  }
}
