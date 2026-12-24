import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { dynamicTextRef } from '@/lib/utils/battle/kit';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { caster as wfrpCaster } from '@/systems/wfrp/rules/magic/__tests__/fixtures';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const map = { cols: 40, rows: 10, background: null, opacity: 0.3 };

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const hurt = () =>
    at(
        ['bleeding', 'fatigued'].reduce(
            (p, key) =>
                applyWfrpConditionTo(p, {
                    key: key as 'bleeding',
                    levels: 3,
                    round: 1,
                    sourceName: dynamicTextRef('x'),
                }).participant,
            makeParticipant({
                id: 'a',
                side: ParticipantSide.ALLY,
                hp: 5,
                maxHp: 30,
            })
        ),
        3
    );

const sealSpell = (): CastableSpell => ({
    id: 'sp',
    name: 'Sear Seal',
    level: 1,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: { kind: 'ally' },
        resolution: { kind: 'auto' },
        effects: [
            { kind: 'heal', amount: { percentOf: 'maxHp', value: 30 } },
            {
                kind: 'wfrpCleanse',
                conditions: ['bleeding'],
                levels: 'all',
                affects: 'targets',
            },
        ],
        raceModifiers: [],
        casting: { magic: { cn: 2, kind: 'arcane', overcast: null } },
    } as unknown as SpellDefinition,
});

const run = (roll: number) => {
    const caster = at(wfrpCaster(), 0);

    return castSpell({
        rules: WFRP_RULES,
        caster,
        spell: sealSpell(),
        targetIds: ['a'],
        allParticipants: [caster, hurt()],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.4,
        map,
        castTest: { roll },
    });
};

const ally = (r: ReturnType<typeof run>) =>
    r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === 'a'
    ) as BattleParticipant;

describe('a cleanse spell in castSpell', () => {
    it('heals and removes the condition on a passed test', () => {
        const r = run(30);

        expect(r.success).toBe(true);
        expect(ally(r).combatStats.currentHp).toBeGreaterThan(5);
        expect(conditionLevel(ally(r), 'bleeding')).toBe(0);
        expect(conditionLevel(ally(r), 'fatigued')).toBe(3);
    });

    it('removes nothing on a failed test', () => {
        const r = run(99);

        expect(conditionLevel(ally(r), 'bleeding')).toBe(3);
    });
});
