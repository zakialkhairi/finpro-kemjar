import crypto from "crypto";

/**
 * Hashes a plaintext password using scrypt with a random 16-byte salt.
 *
 * @param plainPassword - Raw plaintext password supplied by the user.
 * @returns Salted password hash formatted as `scrypt$<saltHex>$<hashHex>`.
 */
export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash in constant time.
 *
 * @param plainPassword - Raw plaintext password to verify.
 * @param storedHash - Stored hash formatted as `scrypt$<saltHex>$<hashHex>`.
 * @returns `true` if the password matches the stored hash; otherwise `false`.
 */
export function verifyPassword(
  plainPassword: string,
  storedHash: string,
): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) {
    return false;
  }

  const derived = crypto.scryptSync(plainPassword, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, original);
}
