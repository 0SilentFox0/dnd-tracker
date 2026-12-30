import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { sharedModules } from '@/scripts/shared/shared-layer';
import {
    isAllowedCorePath,
    layerOfFile,
} from '@/scripts/shared/system-core-roots.mjs';
import { importSpecs } from '@/scripts/shared/system-ratchet/import-specs';
import { SHARED_DIR } from '@/scripts/shared/system-requires.mjs';

const ROOT = path.resolve(__dirname, '../..');

const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const modules = sharedModules(ROOT);

const specs = modules.flatMap(({ file }) =>
    importSpecs(file, read(file))
        .filter((spec) => spec.startsWith('@/'))
        .map((spec) => ({ file, spec }))
);

const tmpDirs: string[] = [];

afterEach(() => {
    for (const dir of tmpDirs.splice(0))
        fs.rmSync(dir, { recursive: true, force: true });
});

describe('shared layer of systems', () => {
    it('takes from core only what a system may take', () =>
        expect(
            specs.filter(
                ({ file, spec }) => !isAllowedCorePath(spec, layerOfFile(file))
            )
        ).toEqual([]));

    it('imports no system', () =>
        expect(
            specs.filter(
                ({ spec }) =>
                    spec.startsWith('@/systems/') &&
                    !spec.startsWith(`@/systems/${SHARED_DIR}/`)
            )
        ).toEqual([]));

    it('has no module without a consumer', () =>
        expect(modules.filter((m) => m.consumers.length === 0)).toEqual([]));

    it('lists exactly the modules with one consumer in the ratchet', () =>
        expect(
            modules
                .filter((m) => m.consumers.length === 1)
                .map((m) => ({ file: m.file, consumer: m.consumers[0] }))
        ).toEqual(
            JSON.parse(read('ratchets/shared-single-consumer.json'))
        ));

    it('has no meta.ts and declares no i18n', () => {
        expect(
            fs.existsSync(path.join(ROOT, 'systems', SHARED_DIR, 'meta.ts'))
        ).toBe(false);
        expect(
            modules.filter((m) => /\bi18n\s*:/.test(read(m.file)))
        ).toEqual([]);
    });

    it('counts systems, through shared modules too, and not tests', () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-layer-'));

        tmpDirs.push(root);

        const write = (rel: string, text: string) => {
            fs.mkdirSync(path.dirname(path.join(root, rel)), {
                recursive: true,
            });
            fs.writeFileSync(path.join(root, rel), text);
        };

        const use = (name: string) =>
            `import '@/systems/${SHARED_DIR}/rules/${name}';\n`;

        write('systems/_shared/rules/a.ts', "import './helper';\n");
        write('systems/_shared/rules/helper.ts', '');
        write('systems/_shared/rules/orphan.ts', '');
        write('systems/alpha/rules/x.ts', use('a'));
        write('systems/beta/rules/x.ts', use('a'));
        write('systems/beta/__tests__/x.test.ts', use('orphan'));

        expect(sharedModules(root)).toEqual([
            {
                file: 'systems/_shared/rules/a.ts',
                consumers: ['alpha', 'beta'],
            },
            {
                file: 'systems/_shared/rules/helper.ts',
                consumers: ['alpha', 'beta'],
            },
            { file: 'systems/_shared/rules/orphan.ts', consumers: [] },
        ]);
    });
});
