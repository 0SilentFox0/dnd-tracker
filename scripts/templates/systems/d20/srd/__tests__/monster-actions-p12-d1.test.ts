import { describe, expect, it } from 'vitest';

import { MONSTER_ACTION_OVERRIDES } from '../overrides/monster-actions';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const ROWS = {
    lamia: 'srd-2024_lamia_corrupting-touch',
    nalfeshnee: 'srd-2024_nalfeshnee_horror-nimbus-recharge-5-6',
    cloaker: 'srd-2024_cloaker_moan',
    dretch: 'srd-2024_dretch_fetid-cloud-1-day',
    harpy: 'srd-2024_harpy_luring-song',
};

const effects = (key: string) =>
    MONSTER_ACTION_OVERRIDES[key].spellEffects as SpellEffect[];

const cast = (key: string, roll: number): BattleParticipant => {
    const caster = makeParticipant({ id: 'c' });

    const target = makeParticipant({
        id: 'e',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
    });

    const spell: CastableSpell = {
        id: key,
        name: key,
        level: 0,
        groupId: null,
        definition: {
            dice: 1,
            dieSides: 6,
            cost: 'action',
            targeting: { kind: 'enemy' },
            resolution: {
                kind: 'save',
                ability: 'wisdom',
                onSuccess: 'none',
                dc: 11,
                ...MONSTER_ACTION_OVERRIDES[key].resolution,
            },
            effects: effects(key),
            raceModifiers: [],
        } as CastableSpell['definition'],
    };

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell,
        targetIds: ['e'],
        allParticipants: [caster, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [2, 2, 2, 2, 2, 2],
        saveRolls: [{ participantId: 'e', roll }],
        attackRolls: [{ participantId: 'e', roll: 20 }],
        rng: seq(0.5),
        castLevel: 0,
        slotKey: '0',
    } as never);

    return r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === 'e'
    ) as BattleParticipant;
};

const fx = (p: BattleParticipant) => p.battleData.activeEffects;

describe('p12 D1 monster rows', () => {
    it('rows satisfy the schema', () => {
        for (const key of Object.values(ROWS))
            for (const e of effects(key))
                expect(SpellEffectSchema.safeParse(e).success, key).toBe(true);
    });

    it('lamia curse lasts an hour (600 rounds) for charmed and poisoned', () => {
        const dur = effects(ROWS.lamia)
            .filter((e) => e.kind === 'applyCondition')
            .map((e) => e.kind === 'applyCondition' && e.duration);

        expect(dur).toEqual([{ rounds: 600 }, { rounds: 600 }]);
    });

    it('nalfeshnee frightened breaks on damage and ends out of sight', () => {
        expect(effects(ROWS.nalfeshnee)).toContainEqual(
            expect.objectContaining({
                condition: 'frightened',
                breakOnDamage: true,
                endsOn: ['outOfSight'],
            })
        );
    });

    it('cloaker moan gives 24 h immunity after a save', () => {
        expect(MONSTER_ACTION_OVERRIDES[ROWS.cloaker].resolution).toEqual({
            immunityAfterSave: { hours: 24 },
        });
    });

    it('dretch: poisoned plus a linked action-or-bonus, no-reaction grant', () => {
        const grant = effects(ROWS.dretch).find(
            (e) => e.kind === 'grantAbility'
        );

        expect(grant).toMatchObject({
            linkedToCondition: 'poisoned',
            markers: ['action_or_bonus', 'no_reaction'],
        });
    });

    it('harpy: Humanoid/Giant only, 24 h immunity, one save on charmed', () => {
        const row = MONSTER_ACTION_OVERRIDES[ROWS.harpy];

        expect(row.filter).toEqual({ creatureTypes: ['humanoid', 'giant'] });
        expect(row.resolution).toEqual({ immunityAfterSave: { hours: 24 } });

        const saves = effects(ROWS.harpy).filter(
            (e) => 'saveEnds' in e && e.saveEnds
        );

        expect(saves).toHaveLength(1);
    });

    it('harpy: a failed save charms and links a blocking approach grant', () => {
        const p = cast(ROWS.harpy, 1);

        const charmed = fx(p).find((e) =>
            e.effects.some((m) => m.type === 'charmed')
        );

        const lock = fx(p).find((e) => e.granted && e.linkedTo === charmed?.id);

        expect(charmed?.saveEnds).toMatchObject({ ability: 'wisdom' });
        expect(lock).toBeDefined();
        expect(JSON.stringify(lock)).toContain('approach');
        expect(JSON.stringify(lock)).toContain('skip_action');
        expect(
            fx(cast(ROWS.harpy, 20)).some((e) =>
                e.effects.some((m) => m.type === 'charmed')
            )
        ).toBe(false);
    });
});
