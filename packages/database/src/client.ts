import { PrismaClient } from '@prisma/client';
import { getRedisClient } from '@packages/redis';
import { createLogger } from '@packages/logger';

const logger = createLogger('database');

const globalForPrisma = global as unknown as { prisma: any };

const createPrismaClient = () => {
    const prisma = new PrismaClient({
        log: ['error', 'warn'],
    });

    return prisma.$extends({
        query: {
            $allModels: {
                async findUnique({ model, operation, args, query }) {
                    return handleCache(model, args, query);
                },
                async findFirst({ model, operation, args, query }) {
                    if (args.where && (args.where as any).id) {
                        return handleCache(model, args, query);
                    }
                    return query(args);
                },
                async update({ model, operation, args, query }) {
                    const result = await query(args);
                    await invalidateCache(model, result);
                    return result;
                },
                async delete({ model, operation, args, query }) {
                    const result = await query(args);
                    await invalidateCache(model, result);
                    return result;
                },
            }
        }
    });
};

const handleCache = async (model: string, args: any, query: any) => {
    // Skip cache if selecting specific fields or including relations
    // as it complicates cache invalidation and serialization
    if (args.select || args.include) {
        return query(args);
    }

    // Only cache lookups by ID
    const id = args.where?.id;
    if (!id) return query(args);

    // Safety: If finding with additional filters that are complex, skip cache
    if (args.where) {
        const hasComplexFilters = Object.values(args.where).some(v =>
            typeof v === 'object' && v !== null && !(v instanceof Date)
        );
        if (hasComplexFilters) return query(args);
    }

    const redis = getRedisClient();
    const key = `prisma:${model}:${id}`;

    try {
        const cached = await redis.get(key);
        if (cached) {
            const data = deserializeDates(JSON.parse(cached));

            // Validate simple filters (e.g. userId, isDeleted)
            if (args.where) {
                const isValid = Object.entries(args.where).every(([k, v]) => {
                    if (k === 'id') return true;
                    if (v === undefined) return true;
                    if (v instanceof Date) {
                        const d = data[k];
                        return d instanceof Date && d.getTime() === v.getTime();
                    }
                    return data[k] === v;
                });

                if (!isValid) return null;
            }

            return data;
        }
    } catch (err) {
        logger.error(err as Error, '[PrismaCache] Redis get error');
    }

    const result = await query(args);

    if (result) {
        try {
            // Set 1 hour TTL
            await redis.setex(key, 3600, JSON.stringify(result));
        } catch (err) {
            logger.error(err as Error, '[PrismaCache] Redis set error');
        }
    }

    return result;
}

const invalidateCache = async (model: string, result: any) => {
    if (!result || !result.id) return;
    const redis = getRedisClient();
    const key = `prisma:${model}:${result.id}`;
    try {
        await redis.del(key);
        logger.info(`[PrismaCache] Invalidated ${key}`);
    } catch (err) {
        logger.error(err as Error, '[PrismaCache] Redis del error');
    }
}

const dateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/;

const deserializeDates = (obj: any): any => {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === 'string') {
        if (dateRegex.test(obj)) return new Date(obj);
        return obj;
    }
    if (Array.isArray(obj)) {
        return obj.map(deserializeDates);
    }
    if (typeof obj === 'object') {
        const result: any = {};
        for (const key of Object.keys(obj)) {
            result[key] = deserializeDates(obj[key]);
        }
        return result;
    }
    return obj;
}

export const prisma = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
