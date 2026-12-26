import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const seen = vi.hoisted(() => ({
    inputs: [] as { round?: number; map?: unknown }[],
}));

vi.mock('@/lib/utils/battle/damage/consequences', async (importOriginal) => {
    const actual =
        await importOriginal<
            typeof import('@/lib/utils/battle/damage/consequences')
        >();

    return {
        ...actual,
        applyDamageConsequences: (
            args: Parameters<typeof actual.applyDamageConsequences>[0]
        ) => {
            seen.inputs.push(args);

            return actual.applyDamageConsequences(args);
        },
    };
});

import {
    makeEffect,
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { dealResistedDamage } from '@/lib/utils/battle/damage/resisted-ability-damage';
import { hazardHit } from '@/lib/utils/battle/grid/obstacles/hazard';
import { resolvePendingHits } from '@/lib/utils/battle/spell/pending-hits';
import { takeDots } from '@/lib/utils/battle/turn/start/take-dots';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const rng = () => 0.5;

const hero = () => {
    const p = makeParticipant({ id: 'hero' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('burn', {
                    type: 'debuff',
                    dotDamage: { damagePerRound: 3, damageType: 'fire' },
                }),
            ],
            pendingHits: [
                {
                    id: 'h1',
                    targetId: 'hero',
                    amount: 3,
                    damageType: 'fire',
                    spellName: 'x',
                    atRound: 7,
                    school: null,
                },
            ],
        },
    };
};

describe('damage outside an attack tells its consequences the round', () => {
    beforeEach(() => {
        seen.inputs.length = 0;
    });

    it('a tick', () => {
        const p = hero();

        takeDots(p, [p], {
            rng,
            rules: DEFAULT_RULES,
            round: 7,
            map: null,
        });

        expect(seen.inputs[0].round).toBe(7);
    });

    it('a hazard', () => {
        const p = hero();

        hazardHit(
            p,
            { kind: 'hazard', damage: { amount: 3, type: 'fire' } },
            7,
            [p],
            rng,
            DEFAULT_RULES,
            null
        );

        expect(seen.inputs[0].round).toBe(7);
    });

    it('a delayed spell hit', () => {
        const p = hero();

        resolvePendingHits([p], 'hero', {
            round: 7,
            rng,
            rules: DEFAULT_RULES,
            map: null,
        });

        expect(seen.inputs[0].round).toBe(7);
    });

    it('damage of an ability', () => {
        const p = hero();

        dealResistedDamage([p], 'hero', 3, 'fire', {
            rules: DEFAULT_RULES,
            rng,
            round: 7,
            map: null,
        });

        expect(seen.inputs[0].round).toBe(7);
    });

    it('damage of a dealDamage effect', () => {
        const striker = makeParticipant({
            id: 'striker',
            abilities: [
                resolved({
                    trigger: { event: 'hit', role: 'attacker' },
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: 3,
                            target: 'eventTarget',
                        },
                    ],
                }),
            ],
        });

        runAbilities(
            [striker, hero()],
            {
                type: 'hit',
                actorId: 'striker',
                targetId: 'hero',
                attackKind: 'melee',
                damage: 5,
            },
            { rules: DEFAULT_RULES, rng, round: 7, map: null }
        );

        expect(seen.inputs[0].round).toBe(7);
        expect(seen.inputs[0].map).toBeNull();
    });
});
