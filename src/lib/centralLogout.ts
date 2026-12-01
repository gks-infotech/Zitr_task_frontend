/** Session flag so auth guards never bounce to /login during central SSO logout. */
export const CENTRAL_LOGOUT_KEY = 'zitr_central_logout';

export function beginCentralLogout(): void {
  try {
    sessionStorage.setItem(CENTRAL_LOGOUT_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function isCentralLogoutInProgress(): boolean {
  try {
    return sessionStorage.getItem(CENTRAL_LOGOUT_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearCentralLogout(): void {
  try {
    sessionStorage.removeItem(CENTRAL_LOGOUT_KEY);
  } catch {
    /* ignore */
  }
}

export function perfLog(label: string, startedAt: number): number {
  const ms = Math.round(performance.now() - startedAt);
  console.info(`[zitr-perf] ${label} ${ms}ms`);
  return ms;
}
