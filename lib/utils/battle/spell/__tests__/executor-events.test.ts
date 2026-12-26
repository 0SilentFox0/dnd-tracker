import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { courageIn, withCourage } from '@/lib/test/courage';
import {
    makeParticipant as bareParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const makeParticipant = (o: Parameters<typeof bareParticipant>[0]) =>
    withCourage(bareParticipant(o), 0);

const moraleOf = (ps: BattleParticipant[], id: string) =>
    courageIn(ps.find((p) => p.basicInfo.id === id));

describe('executor events outside runOwnerAbilities', () => {
    it('zone damage fires damageTaken on the target once', () => {
        const watcher = resolved({
            trigger: { event: 'damageTaken', role: 'target' },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        const caster = makeParticipant({ id: 'c' });

        const foe = makeParticipant({
            id: 'e',
            side: ParticipantSide.ENEMY,
            hp: 50,
            maxHp: 50,
            abilities: [watcher],
        });

        const r = fireTrigger(
            [caster, foe],
            {
                casterId: 'c',
                spellId: 'sg',
                spellName: 'Spirit Guardians',
                side: 'enemies',
                hitKey: 'k',
            },
            {
                effects: [
                    { kind: 'dealDamage', amount: 5, damageType: 'radiant' },
                ],
            } as never,
            'onTurnStart',
            'e',
            { round: 1, rng: seq(0), rules: DEFAULT_RULES }
        );

        expect(
            r.participants.find((p) => p.basicInfo.id === 'e')?.combatStats
                .currentHp
        ).toBe(45);
        expect(moraleOf(r.participants, 'e')).toBe(1);
    });

    it('a healing spell fires healed once', () => {
        const watcher = resolved({
            trigger: { event: 'healed', role: 'target' },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        const cure: CastableSpell = {
            id: 'cw',
            name: 'Cure Wounds',
            level: 1,
            groupId: null,
            definition: {
                dice: 1,
                cost: 'action',
                targeting: { kind: 'ally' },
                resolution: { kind: 'auto' },
                effects: [{ kind: 'heal', amount: { spellRoll: 100 } }],
                raceModifiers: [],
            },
        };

        const base = makeParticipant({ id: 'c' });

        const caster = {
            ...base,
            spellcasting: {
                ...base.spellcasting,
                spellSlots: { '1': { max: 2, current: 2 } },
            },
        };

        const ally = makeParticipant({
            id: 'a',
            hp: 10,
            maxHp: 50,
            abilities: [watcher],
        });

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster,
            spell: cure,
            targetIds: ['a'],
            allParticipants: [caster, ally],
            currentRound: 1,
            battleId: 'b1',
            diceRolls: [5],
            rng: seq(0),
        });

        expect(moraleOf(r.allParticipantsUpdated, 'a')).toBe(1);
    });
});
