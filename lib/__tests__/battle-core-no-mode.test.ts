import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { MAP_MODE_REGISTRY } from '@/lib/utils/battle/modes/registry';

const ROOT = path.resolve(__dirname, '../..');

const CORE_DIRS = [
    'components/battle',
    'lib/hooks/battle',
    'lib/hooks/battles',
    'lib/utils/battle',
    'lib/server/battles',
    'app',
];

// mode folders own their vocabulary; dev/ is the demo playground
const SKIP_SEGMENTS = new Set(['modes', 'dev', '__tests__']);

const MODE_KEYS = Object.keys(MAP_MODE_REGISTRY);

const MODE_WORD = new RegExp(MODE_KEYS.join('|'), 'gi');

// mode-named folders are mode-owned only where mutations and routes are laid out per action
const MODE_FOLDER_PARENTS = [
    'lib/server/battles/mutations',
    'app/api/campaigns/[id]/battles/[battleId]',
];

const isModeFolder = (parent: string, name: string) =>
    MODE_FOLDER_PARENTS.includes(parent) &&
    MODE_KEYS.some((k) => name === k || name.startsWith(`${k}-`));

const exempt: Record<string, number> = JSON.parse(
    fs.readFileSync(
        path.join(ROOT, 'ratchets/battle-core-no-mode-exempt.json'),
        'utf8'
    )
);

function collect(dir: string, out: string[]) {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), {
        withFileTypes: true,
    })) {
        const rel = `${dir}/${entry.name}`;

        if (entry.isDirectory()) {
            if (!SKIP_SEGMENTS.has(entry.name) && !isModeFolder(dir, entry.name))
                collect(rel, out);
        } else if (/\.tsx?$/.test(entry.name)) out.push(rel);
    }
}

function scan(): Record<string, number> {
    const files: string[] = [];

    CORE_DIRS.forEach((d) => collect(d, files));

    const counts: Record<string, number> = {};

    for (const f of files) {
        const n = fs.readFileSync(path.join(ROOT, f), 'utf8').match(MODE_WORD)
            ?.length;

        if (n) counts[f] = n;
    }

    return counts;
}

describe('battle core does not name a map mode', () => {
    it('mentions only fall', () => {
        const found = scan();

        const problems = [
            ...Object.entries(found)
                .filter(([f, n]) => n > (exempt[f] ?? 0))
                .map(([f, n]) => `new mode mention: ${f} has ${n}`),
            ...Object.keys(exempt)
                .filter((f) => (found[f] ?? 0) < exempt[f])
                .map((f) => `lower the entry: ${f}`),
        ];

        expect(problems).toEqual([]);
    });
});
