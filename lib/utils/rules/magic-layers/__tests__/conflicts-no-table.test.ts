import { describe, expect, it, vi } from 'vitest';

import { magicLayerConflicts } from '../conflicts';
import { MAGIC_LAYERS_DEFAULTS } from '../defaults';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

// no installed base lacks both a resource and a test of its own
vi.mock('@/lib/utils/rules/systems', () => ({
    ruleSystemOf: () => ({ magic: {} }),
}));

describe('a base with no slot table', () => {
    it('raises no spell under mana', () => {
        const rules = {
            ...DEFAULT_RULES,
            magicLayers: {
                ...MAGIC_LAYERS_DEFAULTS,
                payment: 'mana' as const,
            },
        };

        expect(
            magicLayerConflicts(rules, {
                abilities: [],
                hasTable: false,
            }).map((c) => c.code)
        ).toEqual(['noSlotTable', 'noRaise']);
    });
});
