import { defineConfig, type Plugin } from 'vitest/config';
import path from 'path';

import { classifyTests, TEST_EXCLUDE } from './vitest.projects';

const tests = classifyTests(__dirname);

// isolated files re-evaluate every module per file, so they import @/lib/test/install-systems only where needed
const project = (
    name: keyof typeof tests,
    isolate: boolean,
    testTimeout?: number
) => ({
    extends: true as const,
    test: {
        name,
        include: tests[name],
        isolate,
        testTimeout,
        provide: { installSystems: name !== 'isolated' },
    },
});

// fakeModule() seams: every importer of these files gets the lib/test wrapper, so a file mocks them without vi.mock and stays in the shared-worker projects
const FAKES = new Map(
    [
        ['lib/db.ts', 'lib/test/fake-db.ts'],
        ['lib/auth.ts', 'lib/test/fake-auth.ts'],
        ['lib/utils/api/api-auth.ts', 'lib/test/fake-api-auth.ts'],
    ].map(([real, fake]) => [
        path.resolve(__dirname, real),
        path.resolve(__dirname, fake),
    ])
);

// the wrappers themselves, and the pool-limit test of the real lib/db
const REAL_IMPORTERS =
    /\/lib\/test\/fake-|\/lib\/__tests__\/db-pool\.test\.ts$/;

const fakeModules: Plugin = {
    name: 'fake-modules',
    enforce: 'pre',
    async resolveId(source, importer, options) {
        if (
            !importer ||
            !/(^|\/)(db|auth|api-auth)(\.ts)?$/.test(source) ||
            REAL_IMPORTERS.test(importer)
        )
            return null;

        const resolved = await this.resolve(source, importer, {
            ...options,
            skipSelf: true,
        });

        return (resolved && FAKES.get(resolved.id)) ?? null;
    },
};

export default defineConfig({
    plugins: [fakeModules],
    test: {
        environment: 'node',
        setupFiles: ['./vitest-setup.ts'],
        exclude: TEST_EXCLUDE,
        projects: [
            project('unit', false),
            project('dom', false),
            project('isolated', true),
            // repo-wide ESLint config loads and import-graph scans run 1s+ alone and several times that under load
            project('ratchets', true, 30_000),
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
