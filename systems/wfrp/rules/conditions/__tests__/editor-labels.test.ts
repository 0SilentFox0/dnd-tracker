import { describe, expect, it } from 'vitest';

import enMagic from '@/messages/en/wfrpMagicEditor.json';
import ukMagic from '@/messages/uk/wfrpMagicEditor.json';
import { WFRP_CONDITION_KEYS } from '@/systems/wfrp/rules/conditions/catalog';

describe('wfrpMagicEditor condition labels', () => {
    it.each([
        ['uk', ukMagic],
        ['en', enMagic],
    ])('%s covers every wfrp condition', (_l, catalog) => {
        const labels = catalog.condition as Record<string, string>;

        for (const key of WFRP_CONDITION_KEYS) expect(labels[key]).toBeTruthy();
    });
});
