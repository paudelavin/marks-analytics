import "server-only";
import bcrypt from "bcryptjs";

// Passwords are stored only as one-way bcrypt hashes. Nobody, the superadmin
// included, can read a password back; they can only set a new one.
const ROUNDS = 12;

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, ROUNDS);
}

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

/** A readable temporary password, shown once to whoever resets it. */
export function generateTempPassword() {
  const words = "sun moon river hill tree star leaf rain snow wind".split(" ");
  const bytes = crypto.getRandomValues(new Uint32Array(3));
  return `${words[bytes[0] % words.length]}-${words[bytes[1] % words.length]}-${1000 + (bytes[2] % 9000)}`;
}
