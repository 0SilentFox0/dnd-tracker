import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

type Resolution = Extract<
    CastableSpell['definition']['resolution'],
    { kind: 'save' }
>;

const spellOf = (
    resolution: Partial<Resolution>,
    targeting: CastableSpell['definition']['targeting'] = { kind: 'enemy' }
): CastableSpell => ({
    id: 'sp',
    name: 'sp',
    level: 1,
    groupId: 'g',
    definition: {
        dice: 0,
        cost: 'action',
        targeting,
        resolution: {
            kind: 'save',
            ability: 'constitution',
            onSuccess: 'none',
            ...resolution,
        },
        effects: [
            { kind: 'applyCondition', condition: 'frightened', duration: { rounds: 3 } },
        ],
        raceModifiers: [],
    } as CastableSpell['definition'],
});

const caster = (): BattleParticipant => {
    const base = makeParticipant({ id: 'c' });

    return {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { '1': { max: 4, current: 4 } },
        },
    };
};

const cast = (
    spell: CastableSpell,
    target: BattleParticipant,
    roll: number,
    self = caster()
) => {
    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: self,
        spell,
        targetIds: [target.basicInfo.id],
        allParticipants: [self, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        saveRolls: [{ participantId: target.basicInfo.id, roll }],
        rng: seq(0.5),
    });

    return r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === target.basicInfo.id
    )!;
};

const afraid = (p: BattleParticipant) =>
    p.battleData.activeEffects.length > 0;

const enemy = () => makeParticipant({ id: 'e', side: ParticipantSide.ENEMY });

const ally = () => makeParticipant({ id: 'a', side: ParticipantSide.ALLY });

describe('resolution.save.dc', () => {
    it('replaces the caster DC', () => {
        const high = spellOf({ dc: 30 });

        const low = spellOf({ dc: 1 });

        expect(afraid(cast(high, enemy(), 19))).toBe(true);
        expect(afraid(cast(low, enemy(), 2))).toBe(false);
    });

    it('without dc the caster DC still decides', () => {
        const plain = spellOf({});

        expect(afraid(cast(plain, enemy(), 1))).toBe(true);
        expect(afraid(cast(plain, enemy(), 20))).toBe(false);
    });
});

describe('saveModeIf autoFail', () => {
    const willing = spellOf({
        saveModeIf: [
            {
                if: { type: 'not', condition: { type: 'actorIsEnemy' } },
                mode: 'autoFail',
            },
        ],
    });

    it('an ally fails without a roll, an enemy still rolls', () => {
        expect(afraid(cast(willing, ally(), 20))).toBe(true);
        expect(afraid(cast(willing, enemy(), 20))).toBe(false);
        expect(afraid(cast(willing, enemy(), 1))).toBe(true);
    });

    it('a type condition fails the save for that type only', () => {
        const plant = spellOf({
            saveModeIf: [
                {
                    if: { type: 'targetCreatureType', types: ['plant'] },
                    mode: 'autoFail',
                },
            ],
        });

        const p = enemy();

        const asPlant = {
            ...p,
            abilities: { ...p.abilities, creatureType: 'plant' },
        } as BattleParticipant;

        expect(afraid(cast(plant, asPlant, 20))).toBe(true);
        expect(afraid(cast(plant, enemy(), 20))).toBe(false);
    });
});

describe('actorIsEnemy in a save condition', () => {
    it('asks whether the saving creature is the caster enemy', () => {
        const adv = spellOf({
            saveModeIf: [{ if: { type: 'actorIsEnemy' }, mode: 'advantage' }],
        });

        const high = (target: BattleParticipant) =>
            castSpell({
                rules: DEFAULT_RULES,
                caster: caster(),
                spell: adv,
                targetIds: [target.basicInfo.id],
                allParticipants: [caster(), target],
                currentRound: 1,
                battleId: 'b',
                diceRolls: [],
                rng: seq(0.1, 0.9),
            }).allParticipantsUpdated.find(
                (p) => p.basicInfo.id === target.basicInfo.id
            )!;

        expect(afraid(high(enemy()))).toBe(false);
        expect(afraid(high(ally()))).toBe(true);
    });
});
