import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { createOTP } from '@better-auth/utils/otp';
import {
  generateRandomString,
  hashPassword,
  symmetricEncrypt,
} from 'better-auth/crypto';
import { Prisma, type PrismaClient } from '../../generated/prisma/client.js';
import { lockAccount, revokeAccountAccess } from '../utils/session-policy.js';
import {
  emailInput,
  fullNameInput,
  passwordInput,
} from '../dto/credentials.dto.js';
import { saveCredential } from '../utils/credentials.js';
import { createDatabase } from '../providers/auth-database.provider.js';

class BootstrapError extends Error {}

async function existingSuperAdmin(db: Prisma.TransactionClient, email: string) {
  const existing = await db.user.findFirst({
    where: { role: 'super_admin' },
    select: { id: true, email: true },
  });
  if (existing) {
    if (existing.email !== email)
      throw new BootstrapError(
        'A Super Admin already exists under a different email.',
      );
    return existing;
  }
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    throw new BootstrapError(
      'This email already belongs to an existing account.',
    );
  }
  return null;
}

type BootstrapInput = {
  email: string;
  fullName: string;
  password: string;
  secret?: Parameters<typeof symmetricEncrypt>[0]['key'];
  totpSecret?: string;
  totpCode?: string;
  recover?: boolean;
};

export async function bootstrapSuperAdmin(
  database: PrismaClient,
  input: BootstrapInput,
) {
  const email = emailInput.parse(input.email);
  const fullName = fullNameInput.parse(input.fullName);
  const existing = await existingSuperAdmin(database, email);
  if (existing && !input.recover) return null;
  if (!existing && input.recover)
    throw new BootstrapError('The Super Admin does not exist.');

  const password = passwordInput.parse(input.password);
  const hasTotpInput =
    input.secret !== undefined ||
    input.totpSecret !== undefined ||
    input.totpCode !== undefined;
  if (
    hasTotpInput &&
    (!input.secret ||
      !input.totpSecret ||
      !input.totpCode ||
      !/^\d{6}$/.test(input.totpCode) ||
      !(await createOTP(input.totpSecret).verify(input.totpCode)))
  ) {
    throw new BootstrapError('The authenticator code did not verify.');
  }
  const backupCodes = input.totpSecret
    ? Array.from(
        { length: 10 },
        () =>
          generateRandomString(5, 'a-z', 'A-Z', '0-9') +
          '-' +
          generateRandomString(5, 'a-z', 'A-Z', '0-9'),
      )
    : undefined;
  const [passwordHash, secret, encryptedBackupCodes] = await Promise.all([
    hashPassword(password),
    input.secret && input.totpSecret
      ? symmetricEncrypt({ key: input.secret, data: input.totpSecret })
      : Promise.resolve(undefined),
    input.secret && backupCodes
      ? symmetricEncrypt({ key: input.secret, data: JSON.stringify(backupCodes) })
      : Promise.resolve(undefined),
  ]);

  try {
    return await database.$transaction(async (tx) => {
      const current = await existingSuperAdmin(tx, email);
      if (current && !input.recover) return null;
      if (input.recover && !current) {
        throw new BootstrapError('The Super Admin does not exist.');
      }
      if (current) {
        await lockAccount(tx, current.id);
        await tx.user.update({
          where: { id: current.id, role: 'super_admin' },
          data: {
            isActive: true,
            banned: false,
            banReason: null,
            banExpires: null,
            mustChangePassword: false,
            twoFactorEnabled: Boolean(secret && encryptedBackupCodes),
          },
        });
        await revokeAccountAccess(tx, current.id);
      }
      const user =
        current ??
        (await tx.user.create({
          data: {
            email,
            fullName,
            role: 'super_admin',
            twoFactorEnabled: Boolean(secret && encryptedBackupCodes),
          },
          select: { id: true },
        }));
      await saveCredential(tx, user.id, passwordHash);
      if (secret && encryptedBackupCodes) {
        const factor = {
          secret,
          backupCodes: encryptedBackupCodes,
          verified: true,
          failedVerificationCount: 0,
          lockedUntil: null,
        };
        await tx.twoFactor.upsert({
          where: { userId: user.id },
          create: { userId: user.id, ...factor },
          update: factor,
        });
      } else {
        await tx.twoFactor.deleteMany({ where: { userId: user.id } });
      }
      await tx.accountAudit.create({
        data: {
          action: current
            ? 'SUPER_ADMIN_RECOVERED'
            : 'SUPER_ADMIN_BOOTSTRAPPED',
          targetId: user.id,
          role: 'super_admin',
        },
      });
      return { id: user.id, backupCodes };
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      if (!input.recover && (await existingSuperAdmin(database, email)))
        return null;
    }
    throw error;
  }
}

async function promptHidden(question: string) {
  const output = new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
  const terminal = createInterface({
    input: process.stdin,
    output,
    terminal: true,
  });
  const cancellation = new AbortController();
  terminal.once('SIGINT', () => cancellation.abort());
  process.stderr.write(question);
  try {
    return await terminal.question('', { signal: cancellation.signal });
  } finally {
    terminal.close();
    process.stderr.write('\n');
  }
}

async function main() {
  const arguments_ = process.argv.slice(2);
  const recover = arguments_[0] === '--recover';
  const [address, ...name] = recover ? arguments_.slice(1) : arguments_;
  if (!address || (!recover && !name.length)) {
    throw new BootstrapError(
      'Usage: npm run auth:bootstrap -- email@example.com Full Name or npm run auth:bootstrap -- --recover email@example.com',
    );
  }
  const email = emailInput.parse(address);
  const fullName = recover
    ? 'Super Admin'
    : fullNameInput.parse(name.join(' '));
  const database = createDatabase();
  try {
    const existing = await existingSuperAdmin(database, email);
    if (existing && !recover) {
      process.stderr.write('Super Admin already exists. No changes made.\n');
      return;
    }
    if (!existing && recover)
      throw new BootstrapError('The Super Admin does not exist.');
    if (!process.stdin.isTTY || !process.stderr.isTTY) {
      throw new BootstrapError(
        'An interactive terminal is required to set the Super Admin password.',
      );
    }
    const password = await promptHidden(
      'Super Admin password (8–128 characters): ',
    );
    passwordInput.parse(password);
    if (password !== (await promptHidden('Confirm password: ')))
      throw new BootstrapError('Passwords do not match.');
    const result = await bootstrapSuperAdmin(database, {
      email,
      fullName,
      password,
      recover,
    });
    if (result) {
      process.stderr.write(`Super Admin ${recover ? 'recovered' : 'created'}.\n`);
    } else {
      process.stderr.write('Super Admin already exists. No changes made.\n');
    }
  } finally {
    await database.$disconnect();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    // Avoid printing Prisma arguments or Zod input values on this credential-handling path.
    const message =
      error instanceof BootstrapError
        ? error.message
        : 'Bootstrap failed. Check the authentication configuration, input, and database migration status.';
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  });
}
