/**
 * Shared validation rules - must match backend (auth.js) exactly.
 * Email: trim, lowercase, valid format (@ and domain like .com, .in).
 * Password: min 8 characters, all printable allowed. No character ratios.
 */

// Must contain @ and domain with at least one dot (e.g. .com, .in)
export const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Email: same as name (letters, numbers only) plus @ and . (no other special characters)
export const EMAIL_ALLOWED_REGEX = /^[a-zA-Z0-9@.]*$/;

export const PASSWORD_MIN_LENGTH = 8;

export function normalizeEmail(email: string): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isValidEmailChars(email: string): boolean {
  return typeof email === "string" && EMAIL_ALLOWED_REGEX.test(email);
}

export function isValidEmailFormat(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (!EMAIL_ALLOWED_REGEX.test(normalized)) return false;
  return EMAIL_FORMAT_REGEX.test(normalized);
}

export function filterEmailInput(value: string): string {
  return value.replace(/[^a-zA-Z0-9@.]/g, "");
}

export function isValidPassword(password: string): boolean {
  return typeof password === "string" && password.length >= PASSWORD_MIN_LENGTH;
}

// Name: 3–30 characters, up to 5 digits, only letters and numbers (no spaces or special characters)
export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 30;
export const NAME_MAX_DIGITS = 5;
const NAME_ALLOWED_REGEX = /^[a-zA-Z0-9]*$/;

export function validateName(name: string | null | undefined): { valid: boolean; value: string | null; error?: string } {
  if (name == null || name === "") return { valid: true, value: null };
  const trimmed = String(name).trim();
  if (trimmed.length < NAME_MIN_LENGTH) return { valid: false, value: null, error: "Name must be at least 3 characters" };
  if (trimmed.length > NAME_MAX_LENGTH) return { valid: false, value: null, error: "Name must be at most 30 characters" };
  if (!NAME_ALLOWED_REGEX.test(trimmed)) return { valid: false, value: null, error: "Name can only contain letters and numbers (no spaces)" };
  const digitCount = (trimmed.match(/\d/g) || []).length;
  if (digitCount > NAME_MAX_DIGITS) return { valid: false, value: null, error: "Name can have at most 5 numbers" };
  return { valid: true, value: trimmed };
}

export function filterNameInput(value: string): string {
  const allowed = value.replace(/[^a-zA-Z0-9]/g, "");
  const digits = (allowed.match(/\d/g) || []).length;
  if (digits <= NAME_MAX_DIGITS) return allowed.slice(0, NAME_MAX_LENGTH);
  let seen = 0;
  return allowed
    .split("")
    .filter((c) => {
      if (/\d/.test(c)) {
        seen++;
        return seen <= NAME_MAX_DIGITS;
      }
      return true;
    })
    .join("")
    .slice(0, NAME_MAX_LENGTH);
}
