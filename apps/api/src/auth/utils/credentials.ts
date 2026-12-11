import type { Prisma } from '../../generated/prisma/client.js';

export function saveCredential(
  database: Prisma.TransactionClient,
  userId: string,
  passwordHash: string,
) {
  const credential = { accountId: userId, providerId: 'credential' };
  return database.account.upsert({
    where: { providerId_accountId: credential },
    create: { ...credential, userId, password: passwordHash },
    update: { password: passwordHash },
  });
}
