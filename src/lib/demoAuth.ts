import { demoCredentials, loginWithPhone } from './api';
import type { RoleKey } from './types';

export async function loginAsRole(role: RoleKey) {
  const creds = demoCredentials[role];
  return loginWithPhone(creds.phone, creds.password);
}
