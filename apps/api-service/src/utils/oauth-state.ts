import crypto from 'crypto';

interface OAuthState {
    userId: string;
    createdAt: Date;
}

// In-memory state storage (use Redis in production)
const oauthStates = new Map<string, OAuthState>();

// Clean up expired states every minute (TTL: 10 minutes)
setInterval(() => {
    const now = Date.now();
    const TTL = 10 * 60 * 1000; // 10 minutes

    for (const [state, data] of oauthStates.entries()) {
        if (now - data.createdAt.getTime() > TTL) {
            oauthStates.delete(state);
        }
    }
}, 60000);

export class OAuthStateManager {
    static createState(userId: string): string {
        const state = crypto.randomUUID();
        oauthStates.set(state, {
            userId,
            createdAt: new Date()
        });
        return state;
    }

    static validateState(state: string): string | null {
        const data = oauthStates.get(state);
        if (!data) {
            return null;
        }

        // Delete state after validation (one-time use)
        oauthStates.delete(state);

        return data.userId;
    }
}
