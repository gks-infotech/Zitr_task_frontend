type AssignableUser = { id: string | number; email?: string | null; full_name?: string | null };

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

/**
 * Users that may be picked as Secondary Assignee: everyone except the Primary.
 * Matches on email as well as id, because synced tenants can hold the same
 * person under more than one user record.
 */
export function secondaryAssigneeOptions<T extends AssignableUser>(users: T[], primaryId: string | number | null | undefined): T[] {
  const primaryKey = norm(primaryId);
  if (!primaryKey) return users;
  const primary = users.find((u) => norm(u.id) === primaryKey);
  const primaryEmail = norm(primary?.email);
  return users.filter((u) => norm(u.id) !== primaryKey && !(primaryEmail && norm(u.email) === primaryEmail));
}

export function isSameAssignee(users: AssignableUser[], a: string | number | null | undefined, b: string | number | null | undefined): boolean {
  if (!norm(a) || !norm(b)) return false;
  if (norm(a) === norm(b)) return true;
  const ua = users.find((u) => norm(u.id) === norm(a));
  const ub = users.find((u) => norm(u.id) === norm(b));
  return !!(ua?.email && ub?.email && norm(ua.email) === norm(ub.email));
}
