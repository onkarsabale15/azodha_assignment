import Redis from 'ioredis';
import 'dotenv/config';
import { createLogger } from '@packages/logger';

const logger = createLogger('redis');

// Singleton Redis Client
let redis: Redis | null = null;

export const getRedisClient = (): Redis => {
    if (!redis) {
        const url = process.env.REDIS_URL || 'redis://localhost:6379';
        redis = new Redis(url);

        redis.on('error', (err) => {
            logger.error(err, '[Redis] Error');
        });

        redis.on('connect', () => {
            logger.info('[Redis] Connected');
        });
    }
    return redis;
};

export const closeRedis = async () => {
    if (redis) {
        await redis.quit();
        redis = null;
    }
};
