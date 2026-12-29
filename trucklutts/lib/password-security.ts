/** Password/reset rules shared by forms and actions. No passwords or reset secrets are logged. */
import { createHash, randomBytes } from "node:crypto";

/** Bcrypt uses at most 72 UTF-8 bytes; reject longer inputs rather than silently truncating them. */
export function passwordError(password: string, confirmation: string) {
  if (password.length < 8) return "Password must be at least 8 characters";
  if (Buffer.byteLength(password, "utf8") > 72) return "Password must be no more than 72 bytes";
  if (password !== confirmation) return "Passwords do not match";
  return null;
}

/** Only a SHA-256 digest is stored in the database; the random secret appears only in the email. */
export function resetTokenDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createResetToken() {
  const token = randomBytes(32).toString("hex");
  return { token, digest: resetTokenDigest(token) };
}

/** A new random version revokes existing sessions without changing the database schema. */
export function newPasswordVersion() {
  return randomBytes(24).toString("hex");
}

export const passwordVersionKey = (userId: string) => `account.password-version.${userId}`;
