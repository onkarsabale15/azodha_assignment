import pino from 'pino';

export const createLogger = (serviceName: string) => {
    const isDev = process.env.NODE_ENV !== 'production';

    return pino({
        name: serviceName,
        level: process.env.LOG_LEVEL || 'info',
        transport: isDev
            ? {
                target: 'pino-pretty',
                options: {
                    colorize: true,
                    translateTime: 'SYS:standard',
                    ignore: 'pid,hostname',
                },
            }
            : undefined,
        redact: {
            paths: ['password', 'token', 'client_secret', 'Authorization', 'access_token', 'refresh_token'],
            censor: '[REDACTED]',
        },
    });
};
