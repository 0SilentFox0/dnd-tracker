/**
 * Vercel ignoreCommand: exit 0 = skip the build, exit 1 = build.
 * Skips commits that touch only docs/tests/ratchets/dev tooling; any doubt builds.
 */
import { execSync } from 'node:child_process';

const BUILD_PATHS = [
    'app',
    'components',
    'data',
    'lib',
    'messages',
    'prisma',
    'public',
    'systems',
    'types',
    'styles',
    'package.json',
    'pnpm-lock.yaml',
    'next.config.ts',
    'vercel.json',
    'proxy.ts',
    'middleware.ts',
    'tsconfig.json',
    'scripts/vercel-build.mjs',
    'scripts/postinstall.mjs',
    'prisma.config.ts',
];

const base = process.env.VERCEL_GIT_PREVIOUS_SHA;

if (!base) {
    process.exit(1);
}

try {
    const changed = execSync(`git diff --name-only ${base} HEAD`, {
        encoding: 'utf8',
    })
        .split('\n')
        .filter(Boolean);

    const needsBuild = changed.some((f) =>
        BUILD_PATHS.some((p) => f === p || f.startsWith(`${p}/`))
    );

    process.exit(needsBuild || changed.length === 0 ? 1 : 0);
} catch {
    process.exit(1);
}
