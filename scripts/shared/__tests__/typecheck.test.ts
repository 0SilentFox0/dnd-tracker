import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import { checkShard, shardOf, SHARDS } from '../typecheck';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-'));

const write = (name: string, text: string) =>
    fs.writeFileSync(path.join(dir, name), text);

write('tsconfig.json', '{"compilerOptions":{"strict":true,"noEmit":true}}');
write('a.ts', "export const a: number = 'first';\n");
write('b.ts', '// padding\n'.repeat(20) + 'export const b = 1;\n');
write('c.ts', '// padding\n'.repeat(20) + 'export const c = 2;\n');
write('z.ts', "export const z: number = 'last';\n");

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('shardOf', () => {
    const items = Array.from({ length: 50 }, (_, i) => ({ size: i % 7 }));

    it.each([1, 2, 3, 4, 7])('covers every item once in %i shards', (count) => {
        const picked = Array.from({ length: count }, (_, index) =>
            shardOf(items, { index, count }, (item) => item.size)
        ).flat();

        expect(picked).toEqual(items);
    });
});

describe('checkShard', () => {
    it('finds together what one program finds', () => {
        const shards = [0, 1, 2].map((index) =>
            checkShard(path.join(dir, 'tsconfig.json'), { index, count: 3 })
        );

        const failed = shards
            .flatMap((shard) => shard.diagnostics)
            .map((d) => path.basename(d.file?.fileName ?? ''));

        expect(failed.sort()).toEqual(['a.ts', 'z.ts']);

        expect(shards.reduce((sum, s) => sum + s.checked, 0)).toBe(
            shards[0].total
        );
    });

    it('reports a broken config', () => {
        write('broken.json', '{"compilerOptions":{"nope":true}}');

        const { diagnostics } = checkShard(path.join(dir, 'broken.json'), {
            index: 0,
            count: 2,
        });

        expect(diagnostics.length).toBeGreaterThan(0);
    });
});

describe('CI', () => {
    const workflow = fs.readFileSync('.github/workflows/test.yml', 'utf8');

    it('runs every shard', () => {
        const all = Array.from({ length: SHARDS }, (_, i) => i + 1);

        expect(workflow).toContain(`shard: [${all.join(', ')}]`);
        expect(workflow).toContain(
            `pnpm typecheck --shard=\${{ matrix.shard }}/${SHARDS}`
        );
    });
});
