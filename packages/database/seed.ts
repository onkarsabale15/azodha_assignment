import { prisma } from './src/index';
import bcrypt from 'bcryptjs';

async function seed() {
    console.log('Seeding database...');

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
    console.log('Created user:', user.email);

    const project = await prisma.project.upsert({
        where: { id: 'test-project-123' },
        update: {},
        create: {
            id: 'test-project-123',
            userId: user.id,
            name: 'Test Project',
        },
    });
    console.log('Created project:', project.name);

    console.log('Seed completed successfully!');
}

seed()
    .catch((e) => {
        console.error('Seed failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
