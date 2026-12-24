import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const { sideEffects } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    sideEffects: string[];
};

const BARE_IMPORT = /^import '@\/([^']+)';/gm;

const sources = [
    'instrumentation-client.ts',
    ...['app', 'components', 'lib', 'systems'].flatMap((dir) =>
        (readdirSync(dir, { recursive: true }) as string[]).map((file) =>
            join(dir, file)
        )
    ),
].filter(
    (file) =>
        /\.tsx?$/.test(file) &&
        !file.includes('__tests__') &&
        !file.startsWith('lib/test/')
);

const listed = (module: string) =>
    sideEffects.some((glob) => `/${module}`.endsWith(glob.replace('**', '')));

it('every module imported only for its effect is listed in sideEffects: the bundler drops the others', () => {
    const imported = new Set(
        sources
            .flatMap((file) => [
                ...readFileSync(file, 'utf8').matchAll(BARE_IMPORT),
            ])
            .map(([, module]) => module)
            .filter((module) => !module.endsWith('.css'))
            .map((module) => `${module}.ts`)
    );

    expect(imported).toContain('lib/zod/locale.ts');
    expect([...imported].filter((module) => !listed(module))).toEqual([]);
});
