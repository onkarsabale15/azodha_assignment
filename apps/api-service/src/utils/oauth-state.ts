import crypto from 'crypto';
import { getRedisClient } from '@packages/redis';

export class OAuthStateManager {
    static async createState(userId: string): Promise<string> {
        const state = crypto.randomUUID();
        const redis = getRedisClient();
        await redis.set(`oauth:state:${state}`, userId, 'EX', 600);
        return state;
    }

    static async validateState(state: string): Promise<string | null> {
        const redis = getRedisClient();
        const key = `oauth:state:${state}`;
        const userId = await redis.get(key);

        if (userId) {

            await redis.del(key);
        }

        return userId;
    }
}
