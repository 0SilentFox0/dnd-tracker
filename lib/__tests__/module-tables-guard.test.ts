import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ROOT } from '@/scripts/shared/system-ratchet';

/** Tables of module content: a module with its own table must not edit these */
const MODULE_TABLE =
    /\bprisma\.(?:mainSkill|skill|artifactSet|career|gameClass|background)\./g;

const FILES = [
    'lib/server/campaigns/campaign-refs.ts',
    'lib/server/content/import/export.ts',
];

describe('module tables in shared content code', () => {
    it.each(FILES)('%s asks the registry', (file) => {
        const text = fs.readFileSync(path.join(ROOT, file), 'utf8');

        expect(text.match(MODULE_TABLE)).toBeNull();
    });
});
