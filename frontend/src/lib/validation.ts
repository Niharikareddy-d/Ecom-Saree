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
export const PASSWORD_MAX_LENGTH = 18;

export const EMAIL_MAX_LENGTH = 100;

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
  if (typeof password !== "string") return false;
  if (password.includes(" ")) return false;
  if (password.length < PASSWORD_MIN_LENGTH) return false;
  if (password.length > PASSWORD_MAX_LENGTH) return false;
  return true;
}

/** Filter password input: remove spaces, limit to PASSWORD_MAX_LENGTH. */
export function filterPasswordInput(value: string): string {
  const noSpaces = value.replace(/\s/g, "");
  return noSpaces.slice(0, PASSWORD_MAX_LENGTH);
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

// First/Last Name: allows one space, up to 15 characters (letters and numbers only)
const NAME_FIELD_ALLOWED_REGEX = /^[a-zA-Z0-9 ]*$/;
const MAX_CHARS = 15;

export function filterNameFieldInput(value: string): string {
  // Allow only letters, numbers, and spaces
  let filtered = value.replace(/[^a-zA-Z0-9 ]/g, "");
  
  // Limit to one space only - remove all spaces first, then allow only one
  const spaceCount = (filtered.match(/\s/g) || []).length;
  if (spaceCount > 1) {
    // Keep only the first space
    const firstSpaceIndex = filtered.indexOf(" ");
    if (firstSpaceIndex >= 0) {
      filtered = filtered.substring(0, firstSpaceIndex + 1) + filtered.substring(firstSpaceIndex + 1).replace(/\s/g, "");
    } else {
      filtered = filtered.replace(/\s/g, "");
    }
  }
  
  // Limit to MAX_CHARS characters
  if (filtered.length > MAX_CHARS) {
    filtered = filtered.substring(0, MAX_CHARS);
  }
  
  return filtered;
}

export function validateNameField(name: string | null | undefined): { valid: boolean; value: string | null; error?: string } {
  if (name == null || name === "") return { valid: true, value: null };
  const trimmed = String(name).trim();
  if (trimmed.length < NAME_MIN_LENGTH) return { valid: false, value: null, error: "Must be at least 3 characters" };
  if (trimmed.length > MAX_CHARS) return { valid: false, value: null, error: `Maximum ${MAX_CHARS} characters allowed` };
  
  // Check allowed characters
  if (!NAME_FIELD_ALLOWED_REGEX.test(trimmed)) return { valid: false, value: null, error: "Can only contain letters, numbers, and one space" };
  
  // Check for multiple spaces
  const spaceCount = (trimmed.match(/\s/g) || []).length;
  if (spaceCount > 1) return { valid: false, value: null, error: "Only one space allowed" };
  
  return { valid: true, value: trimmed };
}
