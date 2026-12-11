import type { BetterAuthOptions } from 'better-auth';
import {
  APIError,
  createAuthMiddleware,
  getAuthoritativeSessionFromCtx,
} from 'better-auth/api';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { readSessionState } from '../utils/session-policy.js';

const challengePaths = new Set([
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
]);
const publicPaths = new Set(['/sign-in/email', '/ok', ...challengePaths]);
const sessionPaths = new Set([
  '/get-session',
  '/sign-out',
  '/password/change',
  '/update-user',
  '/revoke-sessions',
  '/two-factor/enable',
  '/two-factor/disable',
  '/two-factor/generate-backup-codes',
  '/managed-accounts/list',
  '/managed-accounts/create',
  '/managed-accounts/update',
  '/managed-accounts/recover',
  '/managed-accounts/revoke-sessions',
]);

export function createAuthHooks(
  database: PrismaClient,
): Pick<BetterAuthOptions, 'hooks' | 'databaseHooks'> {
  const startedAt = new WeakMap<Request, Date>();
  const enrollmentActors = new WeakMap<
    Request,
    { id: string; role: 'admin' | 'guide' }
  >();

  return {
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const path = ctx.path ?? '';
        if (!publicPaths.has(path) && !sessionPaths.has(path)) {
          throw new APIError('FORBIDDEN');
        }

        if (ctx.request) startedAt.set(ctx.request, new Date());
        ctx.setHeader('Cache-Control', 'no-store');
        const body = ctx.body as Record<string, unknown> | undefined;
        if (challengePaths.has(path) && body?.trustDevice === true) {
          throw new APIError('BAD_REQUEST', {
            message: 'Trusted devices are disabled.',
          });
        }
        if (path === '/sign-in/email' || path === '/ok') return;

        const session = await getAuthoritativeSessionFromCtx(ctx);
        if (!session) {
          if (challengePaths.has(path)) {
            const cookie = ctx.context.createAuthCookie('two_factor');
            const identifier = await ctx.getSignedCookie(
              cookie.name,
              ctx.context.secret,
            );
            if (identifier) {
              const challenge =
                await ctx.context.internalAdapter.findVerificationValue(
                  identifier,
                );
              if (challenge) {
                const user = await database.user.findUnique({
                  where: { id: challenge.value },
                  select: { sessionsValidAfter: true },
                });
                if (!user || challenge.createdAt < user.sessionsValidAfter) {
                  throw new APIError('UNAUTHORIZED', {
                    code: 'INVALID_TWO_FACTOR_COOKIE',
                  });
                }
              }
            }
            return;
          }
          if (
            publicPaths.has(path) ||
            path === '/get-session' ||
            path === '/sign-out'
          )
            return;
          throw new APIError('UNAUTHORIZED');
        }

        const state = await readSessionState(database, session.session);
        if (!state) {
          if (path === '/get-session') return ctx.json(null);
          if (path === '/sign-out') return;
          throw new APIError('UNAUTHORIZED');
        }
        if (path === '/get-session' || path === '/sign-out') return;
        if (state.mustChangePassword && path !== '/password/change') {
          throw new APIError('FORBIDDEN', { code: 'PASSWORD_CHANGE_REQUIRED' });
        }
        if (!state.ready && !state.mustChangePassword) {
          const enrolling =
            state.role === 'admin' &&
            !state.twoFactorEnrolled &&
            (path === '/two-factor/enable' ||
              path === '/two-factor/verify-totp');
          if (!enrolling) {
            throw new APIError('FORBIDDEN', { code: 'TWO_FACTOR_REQUIRED' });
          }
        }

        if (path === '/update-user') {
          const name = body?.name;
          if (
            Object.keys(body ?? {}).some((key) => key !== 'name') ||
            typeof name !== 'string' ||
            !name.trim() ||
            name.length > 200
          ) {
            throw new APIError('BAD_REQUEST');
          }
        }
        if (
          path === '/two-factor/verify-totp' &&
          ctx.request &&
          !state.twoFactorEnrolled &&
          state.role !== 'super_admin'
        ) {
          enrollmentActors.set(ctx.request, {
            id: session.user.id,
            role: state.role,
          });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (!ctx.request || ctx.context.returned instanceof APIError) return;
        const actor = enrollmentActors.get(ctx.request);
        if (actor) {
          await database.accountAudit.create({
            data: {
              action: 'TWO_FACTOR_ENROLLED',
              actorId: actor.id,
              targetId: actor.id,
              role: actor.role,
            },
          });
        }
        if (
          ctx.path === '/two-factor/generate-backup-codes' &&
          ctx.context.session
        ) {
          const { user } = ctx.context.session;
          const state = await readSessionState(
            database,
            ctx.context.session.session,
          );
          if (state && state.role !== 'guide') {
            await database.accountAudit.create({
              data: {
                action: 'BACKUP_CODES_REGENERATED',
                actorId: user.id,
                targetId: user.id,
                role: state.role,
              },
            });
          }
        }
        const result: unknown = ctx.context.returned;
        if (!result || typeof result !== 'object') return;

        // Keep credentials in Better Auth's cookies, including after MFA verification.
        if ('token' in result) {
          const publicResult: Record<string, unknown> = { ...result };
          delete publicResult.token;
          return ctx.json(publicResult);
        }
        if (
          ctx.path === '/get-session' &&
          'session' in result &&
          result.session &&
          typeof result.session === 'object'
        ) {
          const session: Record<string, unknown> = { ...result.session };
          delete session.token;
          return ctx.json({ ...result, session });
        }
      }),
    },
    databaseHooks: {
      session: {
        create: {
          before: async ({ userId }, ctx) => {
            const start = ctx?.request && startedAt.get(ctx.request);
            const user = await database.user.findUnique({
              where: { id: userId },
              select: {
                isActive: true,
                staffMember: { select: { isActive: true } },
                banned: true,
                role: true,
                sessionsValidAfter: true,
              },
            });
            if (
              !start ||
              !user?.isActive ||
              user.banned ||
              (user.role === 'guide' && user.staffMember?.isActive === false) ||
              start < user.sessionsValidAfter
            ) {
              throw new APIError('UNAUTHORIZED', {
                code: 'INVALID_EMAIL_OR_PASSWORD',
                message: 'Invalid email or password',
              });
            }
            return {
              data: {
                authenticationStartedAt: start,
                // A replacement session created during enrollment already has a parent session.
                secondFactorVerified:
                  challengePaths.has(ctx?.path ?? '') && !ctx?.context.session,
              },
            };
          },
        },
      },
      verification: {
        create: {
          before: async (record, ctx) => {
            if (
              ctx?.path !== '/sign-in/email' ||
              !record.identifier.startsWith('2fa-') ||
              record.identifier.startsWith('2fa-attempts-')
            )
              return;
            const start = ctx.request && startedAt.get(ctx.request);
            const user = await database.user.findUnique({
              where: { id: record.value },
              select: { sessionsValidAfter: true },
            });
            if (!start || !user || start < user.sessionsValidAfter)
              return false;
            return { data: { createdAt: start } };
          },
        },
      },
    },
  };
}
