import { createHash } from 'node:crypto';
import type { DBAdapter, DBTransactionAdapter, Where } from 'better-auth';

// Better Auth needs the original token for cookies. MariaDB receives only its digest.
function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function activeSessionWhere(where: Where[] = []): Where[] {
  return [
    ...where.map((condition) => {
      if (condition.field !== 'token') return condition;
      const { value } = condition;
      return {
        ...condition,
        value: Array.isArray(value)
          ? value.map((token) => hashSessionToken(String(token)))
          : typeof value === 'string'
            ? hashSessionToken(value)
            : value,
      };
    }),
    { field: 'revokedAt', value: null },
  ];
}

function tokenFrom(where: Where[]) {
  const token = where.find((condition) => condition.field === 'token')?.value;
  return typeof token === 'string' ? token : null;
}

function wrap(adapter: DBTransactionAdapter): DBTransactionAdapter {
  return {
    ...adapter,
    async create<T extends Record<string, unknown>, R = T>(
      args: Parameters<DBTransactionAdapter['create']>[0] & {
        data: Omit<T, 'id'>;
      },
    ) {
      if (args.model !== 'session') return adapter.create<T, R>(args);
      const token = (args.data as { token?: string }).token;
      if (!token) throw new Error('Better Auth session token is missing.');
      const result = await adapter.create<T, R>({
        ...args,
        data: { ...args.data, token: hashSessionToken(token) },
      });
      return Object.assign({}, result, { token });
    },
    async findOne<T>(args: Parameters<DBTransactionAdapter['findOne']>[0]) {
      if (args.model !== 'session') return adapter.findOne<T>(args);
      const result = await adapter.findOne<T>({
        ...args,
        where: activeSessionWhere(args.where),
      });
      const token = tokenFrom(args.where);
      return result && token ? Object.assign({}, result, { token }) : result;
    },
    findMany(args) {
      if (args.model !== 'session') return adapter.findMany(args);
      return adapter.findMany({
        ...args,
        where: activeSessionWhere(args.where),
      });
    },
    async update<T>(args: Parameters<DBTransactionAdapter['update']>[0]) {
      if (args.model !== 'session') return adapter.update<T>(args);
      const result = await adapter.update<T>({
        ...args,
        where: activeSessionWhere(args.where),
      });
      const token = tokenFrom(args.where);
      return result && token ? Object.assign({}, result, { token }) : result;
    },
    async delete(args) {
      if (args.model !== 'session') return adapter.delete(args);
      await adapter.updateMany({
        ...args,
        where: activeSessionWhere(args.where),
        update: { revokedAt: new Date() },
      });
    },
    deleteMany(args) {
      if (args.model !== 'session') return adapter.deleteMany(args);
      return adapter.updateMany({
        ...args,
        where: activeSessionWhere(args.where),
        update: { revokedAt: new Date() },
      });
    },
  };
}

export function protectSessionTokens(adapter: DBAdapter): DBAdapter {
  return {
    ...wrap(adapter),
    transaction: (callback) => adapter.transaction((tx) => callback(wrap(tx))),
  };
}
