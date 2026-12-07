/** Lowercase and drop whitespace as the user types or pastes an email. */
export function normalizeEmailInput(value: string): string {
  return value.replace(/\s+/g, '').toLowerCase();
}

const EMAIL_RE = /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function isValidEmail(value: string): boolean {
  const email = normalizeEmailInput(value);
  if (!email || email.length > 254 || email.includes('..')) return false;
  const at = email.indexOf('@');
  if (at <= 0 || at !== email.lastIndexOf('@')) return false;
  if (email.slice(0, at).length > 64) return false;
  return EMAIL_RE.test(email);
}
