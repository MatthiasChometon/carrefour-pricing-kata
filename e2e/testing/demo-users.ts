/** The two roles of the API's tokens (back/auth/domain/account/role.ts). */
export type Role = 'pricing_manager' | 'data_analyst';

export type DemoUser = { role: Role; email: string; password: string };

/** Accounts created by the back's seed (`db/seed/0007_app_users.sql`), local demo only. */
export const DEMO_USERS: Record<Role, DemoUser> = {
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
};
