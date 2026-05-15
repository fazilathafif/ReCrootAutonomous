import { prisma } from '../app';

export function tenantPrisma(tenantId: string) {
  return prisma.$extends({
    query: {
      $allModels: {
        async findMany({ args, query }: { args: Record<string, unknown>; query: (args: Record<string, unknown>) => unknown }) {
          args['where'] = { ...(args['where'] as Record<string, unknown> ?? {}), tenantId };
          return query(args);
        },
        async findFirst({ args, query }: { args: Record<string, unknown>; query: (args: Record<string, unknown>) => unknown }) {
          args['where'] = { ...(args['where'] as Record<string, unknown> ?? {}), tenantId };
          return query(args);
        },
        async count({ args, query }: { args: Record<string, unknown>; query: (args: Record<string, unknown>) => unknown }) {
          args['where'] = { ...(args['where'] as Record<string, unknown> ?? {}), tenantId };
          return query(args);
        },
        async create({ args, query }: { args: Record<string, unknown>; query: (args: Record<string, unknown>) => unknown }) {
          (args['data'] as Record<string, unknown>).tenantId = tenantId;
          return query(args);
        },
        async createMany({ args, query }: { args: Record<string, unknown>; query: (args: Record<string, unknown>) => unknown }) {
          if (Array.isArray(args['data'])) {
            args['data'] = (args['data'] as Record<string, unknown>[]).map((d) => ({ ...d, tenantId }));
          }
          return query(args);
        },
      },
    },
  });
}
