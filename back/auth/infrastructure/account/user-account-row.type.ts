/** A row of `app_user` as pg returns it: the role is whatever text the column holds. */
export type UserAccountRow = {
  id: string;
  email: string;
  password_hash: string;
  role: string;
};
