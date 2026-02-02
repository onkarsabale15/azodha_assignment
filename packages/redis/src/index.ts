import Redis from 'ioredis';
import 'dotenv/config';

// Singleton Redis Client
let redis: Redis | null = null;

export const getRedisClient = (): Redis => {
    if (!redis) {
        const url = process.env.REDIS_URL || 'redis://localhost:6379';
        redis = new Redis(url);

        redis.on('error', (err) => {
            console.error('[Redis] Error:', err);
        });

        redis.on('connect', () => {
            console.log('[Redis] Connected');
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
