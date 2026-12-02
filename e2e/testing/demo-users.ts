export type DemoUser = { role: string; email: string; password: string };

/**
 * Accounts created by the back's seed (`db/seed/0007_app_users.sql`), local demo only. Keyed by the
 * role of the API's tokens (back/auth/domain/account/role.ts): the only list of roles the e2e keeps.
 */
export const DEMO_USERS = {
  pricing_manager: {
    role: 'pricing_manager',
    email: 'manager@oneprice.example',
    password: 'demo-manager-password',
  },
  data_analyst: {
    role: 'data_analyst',
    email: 'analyst@oneprice.example',
    password: 'demo-analyst-password',
  },
} as const satisfies { [Role in string]: DemoUser & { role: Role } };

export type Role = keyof typeof DEMO_USERS;
