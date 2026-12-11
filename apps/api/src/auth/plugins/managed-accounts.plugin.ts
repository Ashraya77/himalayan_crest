import type { BetterAuthPlugin } from 'better-auth';
import {
  APIError,
  createAuthEndpoint,
  freshSessionMiddleware,
  sensitiveSessionMiddleware,
} from 'better-auth/api';
import { deleteSessionCookie } from 'better-auth/cookies';
import { Prisma, type PrismaClient } from '../../generated/prisma/client.js';
import { managedAccountRole } from '../config/auth.permissions.js';
import {
  changePasswordBody,
  createManagedAccountBody,
  listManagedAccountsQuery,
  targetBody,
  updateManagedAccountBody,
} from '../dto/managed-accounts.dto.js';
import {
  accountFields,
  provisionAccount,
  temporaryPassword,
} from '../utils/account-provisioning.js';
import { saveCredential } from '../utils/credentials.js';
import {
  lockAccount,
  readSessionState,
  revokeAccountAccess,
  type SessionIdentity,
} from '../utils/session-policy.js';

async function scope(
  db: Prisma.TransactionClient,
  session: SessionIdentity,
  action: Parameters<typeof managedAccountRole>[1],
) {
  const actor = await readSessionState(db, session);
  if (!actor?.ready) throw new APIError('FORBIDDEN');
  const role = managedAccountRole(actor.role, action);
  if (!role) throw new APIError('FORBIDDEN');
  return role;
}

export function managedAccounts(database: PrismaClient) {
  return {
    id: 'managed-accounts',
    endpoints: {
      changeOwnPassword: createAuthEndpoint(
        '/password/change',
        {
          method: 'POST',
          use: [sensitiveSessionMiddleware],
          body: changePasswordBody,
        },
        async (ctx) => {
          const { currentPassword, newPassword } = ctx.body;
          if (currentPassword === newPassword) {
            throw new APIError('BAD_REQUEST', {
              message: 'Choose a different password.',
            });
          }

          const { session } = ctx.context.session;
          const key = { providerId: 'credential', accountId: session.userId };
          const credential = await database.account.findUnique({
            where: { providerId_accountId: key },
            select: { id: true, password: true },
          });
          if (
            !credential?.password ||
            !(await ctx.context.password.verify({
              hash: credential.password,
              password: currentPassword,
            }))
          ) {
            throw new APIError('BAD_REQUEST', {
              message: 'Invalid current password.',
            });
          }
          const newHash = await ctx.context.password.hash(newPassword);

          await database.$transaction(async (tx) => {
            await lockAccount(tx, session.userId);
            const state = await readSessionState(tx, session);
            if (!state || (!state.ready && !state.mustChangePassword)) {
              throw new APIError('FORBIDDEN');
            }
            const updated = await tx.account.updateMany({
              where: { id: credential.id, password: credential.password },
              data: { password: newHash },
            });
            if (!updated.count) throw new APIError('CONFLICT');
            await tx.user.update({
              where: { id: session.userId },
              data: { mustChangePassword: false },
            });
            await revokeAccountAccess(tx, session.userId);
            await tx.accountAudit.create({
              data: {
                action: 'PASSWORD_CHANGED',
                actorId: session.userId,
                targetId: session.userId,
                role: state.role,
              },
            });
          });

          deleteSessionCookie(ctx);
          return ctx.json({ success: true });
        },
      ),

      listManagedAccounts: createAuthEndpoint(
        '/managed-accounts/list',
        {
          method: 'GET',
          use: [freshSessionMiddleware],
          query: listManagedAccountsQuery,
        },
        async (ctx) => {
          const role = await scope(
            database,
            ctx.context.session.session,
            'list',
          );
          const accounts = await database.user.findMany({
            where: { role },
            select: accountFields,
            orderBy: { id: 'asc' },
            skip: ctx.query.offset,
            take: 50,
          });
          return ctx.json({ accounts });
        },
      ),

      createManagedAccount: createAuthEndpoint(
        '/managed-accounts/create',
        {
          method: 'POST',
          use: [freshSessionMiddleware],
          body: createManagedAccountBody,
        },
        async (ctx) => {
          const { session } = ctx.context.session;
          await scope(database, session, 'create');
          const { password: suppliedPassword, ...accountData } = ctx.body;
          const password = suppliedPassword ?? temporaryPassword();
          const generatedPassword = suppliedPassword === undefined;
          const passwordHash = await ctx.context.password.hash(password);
          try {
            const account = await database.$transaction(async (tx) => {
              await lockAccount(tx, session.userId);
              const role = await scope(tx, session, 'create');
              return provisionAccount(
                tx,
                session.userId,
                { ...accountData, role },
                passwordHash,
                { mustChangePassword: false },
              );
            });
            ctx.setStatus(201);
            return ctx.json({
              account,
              ...(generatedPassword ? { temporaryPassword: password } : {}),
            });
          } catch (error) {
            if (
              error instanceof Prisma.PrismaClientKnownRequestError &&
              error.code === 'P2002'
            ) {
              throw new APIError('CONFLICT', {
                message: 'Unable to provision this account.',
              });
            }
            throw error;
          }
        },
      ),

      updateManagedAccount: createAuthEndpoint(
        '/managed-accounts/update',
        {
          method: 'POST',
          use: [freshSessionMiddleware],
          body: updateManagedAccountBody,
        },
        async (ctx) => {
          const { session } = ctx.context.session;
          const { userId, ...changes } = ctx.body;
          const account = await database.$transaction(async (tx) => {
            await lockAccount(tx, session.userId);
            const role = await scope(tx, session, 'update');
            await lockAccount(tx, userId);
            const current = await tx.user.findFirst({
              where: { id: userId, role },
              select: { staffMember: { select: { isActive: true } } },
            });
            if (!current) throw new APIError('NOT_FOUND');
            if (
              changes.isActive === true &&
              current.staffMember?.isActive === false
            ) {
              throw new APIError('CONFLICT', {
                message: 'Activate the linked staff profile first.',
              });
            }
            const updated = await tx.user.update({
              where: { id: userId, role },
              data: changes,
              select: accountFields,
            });
            const deactivated = changes.isActive === false;
            if (deactivated) await revokeAccountAccess(tx, userId);
            await tx.accountAudit.create({
              data: {
                action: deactivated ? 'ACCOUNT_DEACTIVATED' : 'ACCOUNT_UPDATED',
                actorId: session.userId,
                targetId: userId,
                role,
              },
            });
            return updated;
          });
          return ctx.json({ account });
        },
      ),

      recoverManagedAccount: createAuthEndpoint(
        '/managed-accounts/recover',
        { method: 'POST', use: [freshSessionMiddleware], body: targetBody },
        async (ctx) => {
          const { session } = ctx.context.session;
          const { userId } = ctx.body;
          await scope(database, session, 'recover');
          const password = temporaryPassword();
          const passwordHash = await ctx.context.password.hash(password);
          await database.$transaction(async (tx) => {
            await lockAccount(tx, session.userId);
            const role = await scope(tx, session, 'recover');
            const updated = await tx.user.updateMany({
              where: { id: userId, role },
              data: { mustChangePassword: false, twoFactorEnabled: false },
            });
            if (!updated.count) throw new APIError('NOT_FOUND');
            await saveCredential(tx, userId, passwordHash);
            await tx.twoFactor.deleteMany({ where: { userId } });
            await revokeAccountAccess(tx, userId);
            await tx.accountAudit.create({
              data: {
                action: 'PASSWORD_RESET',
                actorId: session.userId,
                targetId: userId,
                role,
              },
            });
          });
          return ctx.json({ temporaryPassword: password });
        },
      ),

      revokeManagedSessions: createAuthEndpoint(
        '/managed-accounts/revoke-sessions',
        { method: 'POST', use: [freshSessionMiddleware], body: targetBody },
        async (ctx) => {
          const { session } = ctx.context.session;
          const { userId } = ctx.body;
          await database.$transaction(async (tx) => {
            await lockAccount(tx, session.userId);
            const role = await scope(tx, session, 'revoke');
            const target = await tx.user.findFirst({
              where: { id: userId, role },
              select: { id: true },
            });
            if (!target) throw new APIError('NOT_FOUND');
            await lockAccount(tx, userId);
            await revokeAccountAccess(tx, userId);
            await tx.accountAudit.create({
              data: {
                action: 'SESSIONS_REVOKED',
                actorId: session.userId,
                targetId: userId,
                role,
              },
            });
          });
          return ctx.json({ success: true });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
