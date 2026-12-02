import type { Role } from '@/shared/session/role';

/**
 * Only a pricing manager refreshes the daily statistics; both roles read the reports. The screen
 * hides the button with this, the Server Action re-checks it and the API enforces it last.
 */
export const canRefreshReports = (role: Role | undefined): boolean => role === 'pricing_manager';
