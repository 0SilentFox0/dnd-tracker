import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import {
    previewMechanic,
    previewOdds,
} from '@/lib/utils/rules/mechanics/mechanic-preview';
import { buildStarter } from '@/lib/utils/rules/scales/starters';
import { parseRules } from '@/lib/utils/rules/schema';

const rules = {
    ...parseRules({ system: { key: 'dnd5e' } }),
    scales: { list: [buildStarter('blank', () => 'S', new Set())] },
};

const mechanic: CustomMechanic = {
    id: 'm',
    name: 'M',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'm',
        name: 'M',
        trigger: { event: 'turnStart' },
        effects: [
            EffectSchema.parse({
                kind: 'check',
                scale: 'scale',
                dice: '1d10',
                bonus: { formula: 'scale_scale' },
                atLeast: 11,
                success: [{ kind: 'extraTurn' }],
            }),
        ],
    } as CustomMechanic['ability'],
};

const oddsAt = (value: number) =>
    previewOdds(mechanic, rules, 100, { id: 'scale', value }).extraTurn;

describe('preview of a mechanic at a scale value', () => {
    it('counts the odds and the bonus from the given value', () => {
        expect(oddsAt(0)).toBe(0);
        expect(oddsAt(10)).toBe(1);

        const line = (value: number) =>
            JSON.stringify(
                previewMechanic(mechanic, rules, 1, { id: 'scale', value })
                    .lines
            );

        expect(line(4)).toContain('"bonus":4');
        expect(line(7)).toContain('"bonus":7');
    });
});
