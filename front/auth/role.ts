/** Roles carried by the API's access token (see back/shared/domain/role.ts). */
export const ROLES = ['pricing_manager', 'data_analyst'] as const;

export type Role = (typeof ROLES)[number];
