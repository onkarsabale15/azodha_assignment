export async function register() {
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        const { initNodeInstrumentation } = await import('@packages/tracer/dist/node');
        initNodeInstrumentation('frontend-server');
    }
}
