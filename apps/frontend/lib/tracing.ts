import { initBrowserInstrumentation } from '@packages/tracer/dist/browser';

let isInitialized = false;

export function initTracing() {
    if (isInitialized || typeof window === 'undefined') {
        return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

    initBrowserInstrumentation('frontend', new RegExp(apiUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

    isInitialized = true;
}
