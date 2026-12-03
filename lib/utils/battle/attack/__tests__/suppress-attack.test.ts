import { describe, expect, it } from 'vitest';

import { SWORD } from './helpers';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { hasCondition } from '@/lib/utils/battle/conditions/query';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { calculateAttackRoll } from '@/systems/d20/rules/attack/roll';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';

const at = (p: BattleParticipant, position: GridPoint): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position },
});

const withEffect = (p: BattleParticipant, e: ActiveEffect): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [...p.battleData.activeEffects, e],
    },
});

const base = (id: string): ActiveEffect => ({
    id,
    name: id,
    type: 'buff',
    duration: 10,
    appliedAt: { round: 1, timestamp: new Date(0) },
    effects: [],
});

const antimagic = withEffect(
    at(makeParticipant({ id: 'owner', side: ParticipantSide.ALLY }), { x: 2, y: 2 }),
    {
        ...base('aura'),
        anchoredZone: {
            casterId: 'owner',
            spellId: 'antimagic',
            spellName: 'Antimagic Field',
            radiusFeet: 10,
            side: 'all',
            suppress: 'magic',
        },
    }
);

const blessed = (position: GridPoint) =>
    withEffect(at(makeParticipant({ id: 'hero', side: ParticipantSide.ALLY }), position), {
        ...base('bless'),
        abilityKey: 'spell:bless#0@cleric',
        source: { participantId: 'cleric', name: 'Cleric' },
        abilityEffects: [{ kind: 'modifyStat', stat: 'attackBonus', flat: 4 }],
    });

const bonusAt = (position: GridPoint) => {
    const hero = blessed(position);

    return calculateAttackRoll(hero, SWORD, 10, undefined, undefined, {
        rules: DEFAULT_RULES,
        participants: [antimagic, hero],
        map: testMap(20, 20),
    }).attackBonus;
};

describe('Antimagic suppression on the real attack path', () => {
    it('drops a foreign spell bonus inside the field and keeps it outside', () => {
        const inside = bonusAt({ x: 3, y: 2 });

        const outside = bonusAt({ x: 15, y: 15 });

        expect(outside - inside).toBe(4);
    });
});

describe('suppressConditions through castSpell', () => {
    it('hides the listed condition on the target', () => {
        const caster = at(makeParticipant({ id: 'mage' }), { x: 0, y: 0 });

        const target = withEffect(
            at(makeParticipant({ id: 'ally', side: ParticipantSide.ALLY }), { x: 1, y: 0 }),
            {
                ...base('fear'),
                type: 'condition',
                effects: [{ type: 'frightened', value: 0 }],
            }
        );

        const spell: CastableSpell = {
            id: 'calm',
            name: 'Calm Emotions',
            level: 2,
            groupId: null,
            definition: {
                dice: 0,
                cost: 'action',
                concentration: false,
                targeting: { kind: 'ally' },
                resolution: { kind: 'auto' },
                effects: [
                    {
                        kind: 'suppressConditions',
                        conditions: ['frightened'],
                        rounds: 10,
                    },
                ],
                raceModifiers: [],
            },
        };

        const r = castSpell({
            caster: {
                ...caster,
                spellcasting: {
                    ...caster.spellcasting,
                    spellSlots: { '2': { max: 2, current: 2 } },
                },
            },
            spell,
            targetIds: ['ally'],
            allParticipants: [caster, target],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: () => 0.5,
            map: testMap(10, 10),
            rules: DEFAULT_RULES,
        });

        const after = (r.allParticipantsUpdated as BattleParticipant[]).find(
            (p) => p.basicInfo.id === 'ally'
        ) as BattleParticipant;

        expect(hasCondition(target, 'frightened')).toBe(true);
        expect(hasCondition(after, 'frightened')).toBe(false);
        expect(after.battleData.activeEffects[0].suppressedUntil).toBe(10);
    });
});
