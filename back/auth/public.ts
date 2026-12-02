/**
 * The public entry point of the auth slice: the only file another slice may import from it
 * (enforced by ESLint). Roles are auth's concept; the other slices only tag their routes.
 */
export { Roles } from './application/access-control/roles/roles.decorator.ts';
export { ROLES, type Role } from './domain/account/role.ts';
