import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    ABILITY_VARIABLES,
    variableNamesOf,
} from '@/lib/utils/abilities/engine/core/formula/variables';
import { installAbilityModules } from '@/lib/utils/abilities/registry/install';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { WFRP_ABILITY_MODULE } from '@/systems/wfrp/rules/ability-install';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';

const base = (wp: number, fel: number) => ({
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, wp, fel },
});

const wfrpHero = () => {
    const p = makeParticipant({ id: 'w' });

    return {
        ...p,
        abilities: { ...p.abilities, system: slotOf(base(42, 31)) },
    };
};

describe('wfrp ability variables', () => {
    it('reads characteristics and their bonuses', () => {
        const p = wfrpHero();

        expect(ABILITY_VARIABLES.wp(p)).toBe(42);
        expect(ABILITY_VARIABLES.wpb(p)).toBe(4);
        expect(ABILITY_VARIABLES.fb(p)).toBe(3);
    });

    it('is offered only to a wfrp composition', () => {
        expect(variableNamesOf(composition({ key: 'dnd5e' }))).not.toContain(
            'wpb'
        );
        expect(variableNamesOf(composition({ key: 'wfrp' }))).toContain('wpb');
    });

    it('installs next to every other module without a name collision', () => {
        expect(() =>
            installAbilityModules({ wfrp: WFRP_ABILITY_MODULE })
        ).not.toThrow();
    });

    it('gives a number on a d20 participant', () => {
        const value = ABILITY_VARIABLES.wpb(makeParticipant({ id: 'd' }));

        expect(Number.isFinite(value)).toBe(true);
    });
});
