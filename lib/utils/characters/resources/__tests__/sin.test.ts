import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    applyBattleResult,
    applyCharacterResources,
} from '@/lib/utils/characters/resources/battle';
import { editResources } from '@/lib/utils/characters/resources/edit';
import { poolsOf } from '@/lib/utils/characters/resources/pools';
import { applyRest } from '@/lib/utils/characters/resources/rest';
import { CharacterResourcesSchema } from '@/lib/utils/characters/resources/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

const wfrpOpts = {
    pools: poolsOf(WFRP_RULES),
    characteristics: { ...DEFAULT_CHARACTERISTICS, fate: 2 },
};

describe('sin resource', () => {
    it('schema accepts non-negative integers and the edit schema bounds 0-10', () => {
        expect(CharacterResourcesSchema.safeParse({ sin: 10 }).success).toBe(
            true
        );
        expect(CharacterResourcesSchema.safeParse({ sin: -1 }).success).toBe(
            false
        );
        expect(
            poolsOf(WFRP_RULES).find((p) => p.key === 'sin')?.bound
        ).toBe(10);
    });

    it('the DM edit sets it in wfrp only and reset keeps it', () => {
        expect(
            editResources({}, { pools: { sin: 3 } }, undefined, {}, wfrpOpts)
        ).toEqual({ sin: 3 });
        expect(editResources({}, { pools: { sin: 3 } })).toEqual({});
        expect(
            editResources(
                { sin: 3, hp: 1 },
                { reset: true },
                undefined,
                {},
                wfrpOpts
            )
        ).toEqual({ fortune: 2, sin: 3 });
    });

    it('a long rest keeps it', () => {
        expect(
            applyRest(
                'long',
                { sin: 2 },
                {
                    rest: ruleSystemOf(DEFAULT_RULES).rest,
                    rules: DEFAULT_RULES,
                    classes: [],
                    pools: poolsOf(WFRP_RULES),
                }
            ).sin
        ).toBe(2);
    });

    it('is copied into battleData and never written back by the battle', () => {
        const p = applyCharacterResources(
            createMockParticipant(),
            { resources: { sin: 3 }, inspiration: null },
            WFRP_RULES
        );

        expect(wfrpState(p).sin).toBe(3);

        const changed = withWfrpState(p, { sin: 9 });

        expect(applyBattleResult({ sin: 3 }, changed, WFRP_RULES).sin).toBe(3);
    });
});
