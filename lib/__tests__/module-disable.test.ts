import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
    contentKindsOf,
    dmSectionsOf,
} from '@/lib/utils/rules/systems/catalog';
import { ROOT } from '@/scripts/shared/system-ratchet';

const DM_PAGES = 'app/(app)/campaigns/[id]/dm';

const SECTION_PAGES = [
    `${DM_PAGES}/system/[section]/[[...rest]]/page.tsx`,
    `${DM_PAGES}/print/[section]/page.tsx`,
];

const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('switching a module off closes its surface', () => {
    const bare = { key: 'd20', modules: [] as string[] };

    const on = (id: string) => ({ key: 'd20', modules: [id] });

    it.each([
        ['skilltrees', ['skills', 'skill-trees'], ['main-skills', 'skills']],
        ['artifactsets', ['artifact-sets'], ['artifact-sets']],
    ])(
        '%s: sections and content kinds exist only with the module',
        (id, sections, kinds) => {
            for (const section of sections) {
                expect(dmSectionsOf(bare).has(section)).toBe(false);
                expect(dmSectionsOf(on(id)).has(section)).toBe(true);
            }

            for (const kind of kinds) {
                expect(contentKindsOf(bare).has(kind)).toBe(false);
                expect(contentKindsOf(on(id)).has(kind)).toBe(true);
            }
        }
    );

    it.each(['skills', 'main-skills', 'print/skills', 'artifact-sets'])(
        'the core keeps no page of its own for %s',
        (section) =>
            expect(
                fs.existsSync(path.join(ROOT, DM_PAGES, section))
            ).toBe(false)
    );

    it.each(SECTION_PAGES)(
        '%s asks the composition and names no module',
        (file) => {
            const source = read(file);

            expect(source).toContain('loadSystemDmPage(');
            expect(source).not.toContain('@/systems/');
        }
    );
});
