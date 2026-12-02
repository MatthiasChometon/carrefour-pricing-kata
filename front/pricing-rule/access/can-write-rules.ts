import type { Role } from '@/shared/session/role';

/**
 * Only a pricing manager creates, edits, activates, archives or deletes rules; a data analyst
 * reads them. The screens hide the write actions with this, the Server Actions re-check it and
 * the API enforces it last.
 */
export const canWriteRules = (role: Role | undefined): boolean => role === 'pricing_manager';
