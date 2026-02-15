import { prisma } from './src/index';
import bcrypt from 'bcryptjs';
import { createLogger } from '@packages/logger';

const logger = createLogger('database:seed');

async function seed() {
    logger.info('Seeding database...');

    const hashedPassword = await bcrypt.hash('password123', 10);

    const user = await prisma.user.upsert({
        where: { email: 'test@example.com' },
        update: {},
        create: {
            id: 'test-user-123',
            email: 'test@example.com',
            password: hashedPassword,
            name: 'Test User',
        },
    });
    logger.info(`Created user: ${user.email}`);

    const project = await prisma.project.upsert({
        where: { id: 'test-project-123' },
        update: {},
        create: {
            id: 'test-project-123',
            userId: user.id,
            name: 'Test Project',
        },
    });
    logger.info(`Created project: ${project.name}`);

    logger.info('Seed completed successfully!');
}

seed()
    .catch((e) => {
        logger.error(e, 'Seed failed');
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
