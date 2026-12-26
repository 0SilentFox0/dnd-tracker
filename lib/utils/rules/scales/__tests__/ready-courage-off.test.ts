import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { readyEntries } from '@/lib/utils/rules/mechanics/ready/section';
import { offeredReadyScales } from '@/lib/utils/rules/scales/ready/section';
import { upgradeLegacyScales } from '@/lib/utils/rules/scales/ready/upgrade-names';
import { parseRules } from '@/lib/utils/rules/schema';

const OLD = { kind: 'modifyStat', stat: 'morale', value: 1 };

describe('while the module exists', () => {
    it.each([
        ['read', () => parseRules({ system: { key: 'homm' } })],
        [
            'read with a module list',
            () => parseRules({ system: { key: 'homm', modules: ['morale'] } }),
        ],
        ['created', () => parseRules(initialRules({ key: 'homm' }))],
    ])('a campaign %s gets neither the scale nor a mark', (_, build) => {
        const rules = build();

        expect(rules.scales.list).toEqual([]);
        expect(rules.scales.seeded ?? []).toEqual([]);
        expect(
            rules.customMechanics.seeded?.filter((id) => id !== 'counterBlow')
        ).toEqual([]);
    });

    it('stored names are not translated', () => {
        expect(upgradeLegacyScales(OLD)).toBe(OLD);
    });

    it('the scale is offered only where the module is not in the composition', () => {
        const withModule = parseRules({ system: { key: 'homm' } });

        expect(offeredReadyScales(withModule)).toEqual([]);
        expect(
            readyEntries(withModule).map((e) => e.mechanic.ready)
        ).toEqual(['counterBlow']);
        expect(
            offeredReadyScales(parseRules({ system: { key: 'dnd5e' } }))
        ).toHaveLength(1);
    });
});
