import { randomBytes } from 'node:crypto';
import type { Prisma, UserRole } from '../../generated/prisma/client.js';
import { saveCredential } from './credentials.js';

export const accountFields = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  isActive: true,
  role: true,
  mustChangePassword: true,
} satisfies Prisma.UserSelect;

export function temporaryPassword() {
  return randomBytes(24).toString('base64url');
}

export async function provisionAccount(
  db: Prisma.TransactionClient,
  actorId: string,
  data: {
    email: string;
    fullName: string;
    phone?: string | null;
    role: UserRole;
  },
  passwordHash: string,
  options: { mustChangePassword?: boolean } = {},
) {
  const account = await db.user.create({
    data: {
      ...data,
      mustChangePassword: options.mustChangePassword ?? false,
    },
    select: accountFields,
  });
  await saveCredential(db, account.id, passwordHash);
  await db.accountAudit.create({
    data: {
      action: 'ACCOUNT_CREATED',
      actorId,
      targetId: account.id,
      role: account.role,
    },
  });
  return account;
}
