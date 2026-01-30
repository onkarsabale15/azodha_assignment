import { Request, Response } from 'express';
import axios from 'axios';
import { prisma } from '@packages/database';

export class AuthController {

    // Note: In production these should be in Secrets Manager
    private readonly CLIENT_ID = process.env.TODOIST_CLIENT_ID!;
    private readonly CLIENT_SECRET = process.env.TODOIST_CLIENT_SECRET!;
    private readonly REDIRECT_URI = process.env.TODOIST_REDIRECT_URI || 'http://localhost:3002/auth/callback';

    authorize = (req: Request, res: Response) => {
        const state = Math.random().toString(36).substring(7); // Simple state for demo
        const scope = 'data:read_write';
        const url = `https://todoist.com/oauth/authorize?client_id=${this.CLIENT_ID}&scope=${scope}&state=${state}&redirect_uri=${this.REDIRECT_URI}`;

        res.json({ url });
    }

    callback = async (req: Request, res: Response) => {
        const { code, state } = req.query;
        // Mock User ID - In real integration this comes from session/JWT
        const userId = 'user-123';

        if (!code) {
            res.status(400).json({ error: 'Missing code' });
            return;
        }

        try {
            // Exchange Code for Token
            const tokenRes = await axios.post('https://todoist.com/oauth/access_token', {
                client_id: this.CLIENT_ID,
                client_secret: this.CLIENT_SECRET,
                code: String(code),
                redirect_uri: this.REDIRECT_URI
            });

            const accessToken = tokenRes.data.access_token;

            // Get Todoist User Info (optional, but good for ID)
            // We'll skip for now and just save the integration

            await prisma.integration.upsert({
                where: {
                    userId_provider: {
                        userId: userId,
                        provider: 'TODOIST'
                    }
                },
                update: {
                    accessToken: accessToken, // TODO: Encrypt!
                    status: 'ACTIVE'
                },
                create: {
                    userId: userId,
                    provider: 'TODOIST',
                    accessToken: accessToken, // TODO: Encrypt!
                    externalUserId: 'unknown', // Need to fetch from Todoist User API if needed
                    status: 'ACTIVE'
                }
            });

            res.send('Integration successful! You can close this window.');
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'OAuth failed' });
        }
    }
}
