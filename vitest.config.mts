import { defineConfig } from 'vitest/config';
import path from 'path';

import { classifyTests, TEST_EXCLUDE } from './vitest.projects';

const tests = classifyTests(__dirname);

// isolated files re-evaluate every module per file, so they import @/lib/test/install-systems only where needed
const project = (
    name: keyof typeof tests,
    isolate: boolean
) => ({
    extends: true as const,
    test: {
        name,
        include: tests[name],
        isolate,
        // a fresh module graph per file is cheaper in a worker thread than in a forked process (~20% less CPU)
        ...(name === 'isolated' && { pool: 'threads' as const }),
        provide: { installSystems: name !== 'isolated' },
    },
});

export default defineConfig({
    test: {
        environment: 'node',
        setupFiles: ['./vitest-setup.ts'],
        exclude: TEST_EXCLUDE,
        projects: [
            project('unit', false),
            project('dom', false),
            project('isolated', true),
            project('ratchets', true),
        ],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html'],
            include: ['lib/**/*.ts', 'systems/**/*.ts', 'app/api/**/*.ts'],
            exclude: [
                'lib/**/*.test.ts',
                'lib/**/__tests__/**',
                'systems/**/__tests__/**',
                'app/api/**/__tests__/**',
            ],
            thresholds: {
                'lib/**': {
                    lines: 85,
                    statements: 85,
                    functions: 85,
                    branches: 84,
                },
                'app/api/**': {
                    lines: 80,
                    statements: 80,
                    functions: 80,
                    branches: 70,
                },
                'systems/**': {
                    lines: 80,
                    statements: 80,
                    functions: 80,
                    branches: 80,
                },
            },
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './'),
            // Next aliases this itself; vitest needs the same no-op marker module
            'server-only': 'next/dist/compiled/server-only/empty.js',
        },
    },
});
