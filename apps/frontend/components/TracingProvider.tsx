'use client';

import { useEffect, ReactNode } from 'react';
import { initTracing } from '@/lib/tracing';

export function TracingProvider({ children }: { children: ReactNode }) {
    useEffect(() => {
        initTracing();
    }, []);

    return <>{children}</>;
}
