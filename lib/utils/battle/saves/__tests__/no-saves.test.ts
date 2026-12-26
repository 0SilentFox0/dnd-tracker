import { describe, expect, it } from 'vitest';

import { noSaves } from '../none';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { rollInitialSaves } from '@/lib/utils/abilities/engine/core/run/initial-save';
import { buildSpellPick } from '@/lib/utils/battle/flows/spell/pick';
import { castSpell } from '@/lib/utils/battle/spell';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import { finishTurnEffects } from '@/lib/utils/battle/turn/end/end-turn-cleanup';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const ABSENT = 'battleLog.saves.absent';

const caster = makeParticipant({ id: 'c' });

const foe = makeParticipant({
    id: 'foe',
    side: ParticipantSide.ENEMY,
    hp: 30,
    maxHp: 30,
});

const keysOf = (messages: unknown[]) =>
    messages.map((m) => (m as { message?: string }).message);

const hpOf = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'foe')?.combatStats.currentHp;

const ctx = { round: 1, rng: () => 0, rules: WFRP_RULES };

const damage = {
    kind: 'dealDamage',
    amount: 7,
    damageType: 'fire',
    target: 'eventTarget',
} as const;

describe('a stored save in a base without saves counts as passed', () => {
    it('an ability does nothing to its targets and the log says why', () => {
        const out = rollInitialSaves(
            resolved({
                trigger: { event: 'action' },
                save: { ability: 'constitution', dc: 30 },
                effects: [damage],
            }),
            'c',
            ['c', 'foe'],
            [caster, foe],
            ctx as never
        );

        expect([...out.failed]).toEqual([]);
        expect(out.events).toEqual([]);
        expect(keysOf(out.messages)).toEqual([ABSENT]);
    });

    it.each([
        ['half', 27],
        ['none', 30],
    ] as const)('a spell with "%s" on a success leaves %i HP', (onSuccess, hp) => {
        const out = castSpell({
            rules: WFRP_RULES,
            caster,
            spell: {
                id: 'sp',
                name: 'Fireball',
                level: 0,
                groupId: 'evo',
                definition: {
                    dice: 2,
                    cost: 'action',
                    targeting: { kind: 'enemy' },
                    resolution: { kind: 'save', ability: 'dexterity', onSuccess },
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: { spellRoll: 100 },
                            damageType: 'fire',
                        },
                    ],
                    raceModifiers: [],
                },
            },
            targetIds: ['foe'],
            allParticipants: [caster, foe],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [3, 3],
            isDMCast: true,
            rng: seq(0.5),
        });

        expect(hpOf(out.allParticipantsUpdated)).toBe(hp);
        expect(keysOf(out.messages)).toContain(ABSENT);
        expect(JSON.stringify(out)).not.toContain('savingThrows');
    });

    it('a zone spares its target', () => {
        const trigger: ZoneTrigger = {
            save: { ability: 'dexterity' },
            effects: [damage],
        };

        const out = fireTrigger(
            [caster, foe],
            {
                casterId: 'c',
                spellId: 's',
                spellName: 'Web',
                side: 'all',
                hitKey: 'z',
                dc: 15,
            },
            trigger,
            'onTurnStart',
            'foe',
            ctx
        );

        expect(out.failed).toBe(false);
        expect(hpOf(out.participants)).toBe(30);
        expect(keysOf(out.messages)).toEqual([ABSENT]);
    });

    it('a condition that ends by a save ends with the turn of its bearer', () => {
        const bearer: BattleParticipant = {
            ...foe,
            battleData: {
                ...foe.battleData,
                activeEffects: [
                    makeEffect('held', {
                        duration: 10,
                        saveEnds: { ability: 'wisdom', dc: 30 },
                    }),
                    makeEffect('blessed', { duration: 10 }),
                ],
            },
        };

        const out = finishTurnEffects(bearer, {
            participants: [bearer],
            ...ctx,
        });

        expect(
            out.participant.battleData.activeEffects.map((e) => e.id)
        ).toEqual(['blessed']);
        expect(keysOf(out.messages)).toEqual(['battleLog.saves.absentFreed']);
        expect(noSaves.rollEnds(foe, [foe], WFRP_RULES, seq(0))).toEqual({
            participant: foe,
            messages: [],
        });
    });

    it('the cast window asks for no saves', () => {
        const pick = buildSpellPick(
            [caster, foe],
            caster,
            {
                id: 'sp',
                name: 'Fireball',
                level: 0,
                dice: 2,
                targeting: { kind: 'enemy' },
                resolution: {
                    kind: 'save',
                    ability: 'dexterity',
                    onSuccess: 'half',
                },
            } as never,
            WFRP_RULES
        );

        expect(pick.needsSaves).toBe(false);
    });
});
