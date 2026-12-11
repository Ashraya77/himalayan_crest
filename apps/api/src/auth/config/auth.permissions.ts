import { createAccessControl } from 'better-auth/plugins/access';
import type { UserRole } from '../../generated/prisma/enums.js';

export const accessControl = createAccessControl({
  adminAccounts: ['create', 'list', 'update', 'recover', 'revoke'],
  guideAccounts: ['create', 'list', 'update', 'recover', 'revoke'],
  system: ['maintain'],
  business: ['manage'],
  assignedTrips: ['access'],
  personalRecords: ['access'],
});

export const roles = {
  super_admin: accessControl.newRole({
    adminAccounts: ['create', 'list', 'update', 'recover', 'revoke'],
    system: ['maintain'],
  }),
  admin: accessControl.newRole({
    guideAccounts: ['create', 'list', 'update', 'recover', 'revoke'],
    business: ['manage'],
  }),
  guide: accessControl.newRole({
    assignedTrips: ['access'],
    personalRecords: ['access'],
  }),
} satisfies Record<UserRole, ReturnType<typeof accessControl.newRole>>;

type AccountAction = 'create' | 'list' | 'update' | 'recover' | 'revoke';

export function managedAccountRole(actor: UserRole, action: AccountAction) {
  if (roles[actor].authorize({ adminAccounts: [action] }).success)
    return 'admin';
  if (roles[actor].authorize({ guideAccounts: [action] }).success)
    return 'guide';
  return null;
}
