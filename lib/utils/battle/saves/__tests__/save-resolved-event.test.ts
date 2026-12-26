import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { courageIn, withCourage } from '@/lib/test/courage';
import {
    makeEffect,
    makeParticipant as bareParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { castSpell } from '@/lib/utils/battle/spell';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

const makeParticipant = (o: Parameters<typeof bareParticipant>[0]) =>
    withCourage(bareParticipant(o), 0);

const morale = (amount: number) => [
    {
        kind: 'changeScale' as const,
        scale: 'courage',
        op: 'add' as const,
        amount,
    },
];

const watcher = (
    result: 'success' | 'fail',
    role: 'saver' | 'caster',
    delta: number
) =>
    resolved({
        trigger: { event: 'saveResolved', result, role },
        effects: morale(delta),
    });

const byId = (ps: BattleParticipant[], id: string) => {
    const p = ps.find((x) => x.basicInfo.id === id);

    if (!p) throw new Error(id);

    return p;
};

const spell: CastableSpell = {
    id: 'sp',
    name: 'Blast',
    level: 1,
    groupId: null,
    definition: {
        dice: 1,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'half' },
        effects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
    },
};

function castAt(saveRoll: number) {
    const caster = makeParticipant({
        id: 'c',
        abilities: [
            watcher('success', 'caster', 1),
            watcher('fail', 'caster', 2),
        ],
    });

    const withSlots = {
        ...caster,
        spellcasting: {
            ...caster.spellcasting,
            spellSlots: { '1': { max: 2, current: 2 } },
        },
    };

    const target = makeParticipant({
        id: 'e',
        side: ParticipantSide.ENEMY,
        hp: 200,
        maxHp: 200,
        abilities: [watcher('fail', 'saver', 3)],
    });

    return castSpell({
        rules: DEFAULT_RULES,
        caster: withSlots,
        spell,
        targetIds: ['e'],
        allParticipants: [withSlots, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [3],
        saveRolls: [{ participantId: 'e', roll: saveRoll }],
        rng: seq(0.5),
    });
}

describe('saveResolved from a spell save', () => {
    it('a failed save fires once with success=false', () => {
        const r = castAt(1);

        expect(courageIn(r.casterUpdated)).toBe(2);
        expect(courageIn(byId(r.allParticipantsUpdated, 'e'))).toBe(3);
    });

    it('a passed save fires once with success=true', () => {
        const r = castAt(20);

        expect(courageIn(r.casterUpdated)).toBe(1);
        expect(courageIn(byId(r.allParticipantsUpdated, 'e'))).toBe(0);
    });
});

describe('saveResolved from an ability save', () => {
    const ability = resolved({
        trigger: { event: 'hit', role: 'attacker' },
        save: { ability: 'constitution', dc: 15 },
        effects: [
            {
                kind: 'changeScale',
                scale: 'courage',
                op: 'add',
                amount: 0,
                target: 'eventTarget',
            },
        ],
    });

    const hit: AbilityEvent = {
        type: 'hit',
        actorId: 'a',
        targetId: 't',
        attackKind: 'melee',
        damage: 3,
    };

    const run = (roll: number) =>
        runAbilities(
            [
                makeParticipant({
                    id: 'a',
                    abilities: [
                        ability,
                        resolved({
                            trigger: {
                                event: 'saveResolved',
                                result: 'any',
                                role: 'caster',
                                ability: 'constitution',
                            },
                            effects: morale(1),
                        }),
                    ],
                }),
                makeParticipant({ id: 't', side: ParticipantSide.ENEMY }),
            ],
            hit,
            { rules: DEFAULT_RULES, round: 1, rng: seq(roll) }
        );

    it.each([0, 0.99])('fires for the ability save (rng %s)', (roll) => {
        expect(courageIn(byId(run(roll).participants, 'a'))).toBe(1);
    });
});

describe('rollEnds results', () => {
    const carrier = (dc: number): BattleParticipant => {
        const p = makeParticipant({ id: 't' });

        return {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('e1', {
                        saveEnds: { ability: 'wisdom', dc },
                        source: { participantId: 'c', name: 'Caster' },
                    }),
                    makeEffect('plain'),
                ],
            },
        };
    };

    it('d20 reports one entry per save-ends effect', () => {
        const p = carrier(1);

        const out = savesOf(DEFAULT_RULES).rollEnds(
            p,
            [p],
            DEFAULT_RULES,
            seq(0.5)
        );

        expect(out.results).toEqual([
            {
                effectId: 'e1',
                ability: 'wisdom',
                success: true,
                sourceId: 'c',
            },
        ]);
    });

    it('a failed save is reported with success=false', () => {
        const p = carrier(99);

        const out = savesOf(DEFAULT_RULES).rollEnds(
            p,
            [p],
            DEFAULT_RULES,
            seq(0.5)
        );

        expect(out.results?.map((r) => r.success)).toEqual([false]);
    });

    it('end-of-turn save fires saveResolved on the carrier', () => {
        const base = carrier(1);

        const watched = {
            ...base,
            battleData: {
                ...base.battleData,
                resolvedAbilities: [watcher('success', 'saver', 2)],
            },
        };

        const other = makeParticipant({
            id: 'o',
            side: ParticipantSide.ENEMY,
        });

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [watched, other],
            pending: [],
            scene: {
                id: 'b1',
                campaignId: 'c1',
                status: 'active',
                round: 1,
                turnIndex: 0,
                version: 1,
                eventSeq: 0,
                pendingChoice: null,
                startedAt: null,
                completedAt: null,
            },
            rng: seq(0.5),
        });

        expect(courageIn(byId(out.participants, 't'))).toBe(2);
    });
});
