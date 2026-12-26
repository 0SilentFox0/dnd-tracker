import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 600);

const effectsOf = (slug: string) =>
    (get(slug)?.spellEffects ?? []) as SpellEffect[];

const SLUGS = [
    'contagion',
    'suggestion',
    'mass-suggestion',
    'vitriolic-sphere',
    'weird',
    'aura-of-life',
];

const cast = (
    slug: string,
    level: number,
    roll: number,
    option?: number,
    without?: string
): BattleParticipant => {
    const base = makeParticipant({ id: 'c' });

    const c: BattleParticipant = {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { [level]: { max: 1, current: 1 } },
        },
    };

    const target = makeParticipant({
        id: 'e',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
    });

    const spell: CastableSpell = {
        id: slug,
        name: slug,
        level,
        groupId: null,
        definition: {
            dice: 5,
            dieSides: 4,
            cost: 'action',
            targeting: { kind: 'enemy' },
            resolution: get(slug).resolution ?? { kind: 'auto' },
            effects: effectsOf(slug).filter((e) => e.kind !== without),
            raceModifiers: [],
        } as CastableSpell['definition'],
    };

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: c,
        spell,
        targetIds: ['e'],
        allParticipants: [c, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [2, 2, 2, 2, 2, 2],
        saveRolls: [{ participantId: 'e', roll }],
        attackRolls: [{ participantId: 'e', roll: 20 }],
        rng: seq(0.5),
        castLevel: level,
        slotKey: String(level),
        ...(option !== undefined && { optionIndex: option }),
    } as never);

    return r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e')!;
};

const fx = (p: BattleParticipant) => p.battleData.activeEffects;

describe('p11d link/tick data', () => {
    it('rows satisfy the schema', () => {
        for (const slug of SLUGS)
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
    });

    it('vitriolic-sphere: the dot lands on a failed save only and ticks at turn end', () => {
        const failed = cast('vitriolic-sphere', 4, 1);

        expect(fx(failed).find((e) => e.dotDamage)?.dotDamage?.tick).toBe(
            'turnEnd'
        );
        expect(
            fx(cast('vitriolic-sphere', 4, 20)).some((e) => e.dotDamage)
        ).toBe(false);
    });

    it('weird: the dot is linked to frightened and ticks on a failed save', () => {
        const dot = effectsOf('weird').find((e) => e.kind === 'dot');

        expect(dot).toMatchObject({
            linkedToCondition: 'frightened',
            tick: 'failedSave',
        });

        const hit = cast('weird', 9, 1);

        const d = fx(hit).find((e) => e.dotDamage);

        expect(d?.dotDamage?.tick).toBe('failedSave');
        expect(d?.linkedTo).toBeDefined();
    });

    it('suggestion: an order is granted only with the charm and leaves with it', () => {
        for (const slug of ['suggestion', 'mass-suggestion'])
            for (const option of [0, 1, 2]) {
                const p = cast(slug, slug === 'suggestion' ? 2 : 6, 1, option);

                const order = fx(p).find((e) => e.granted);

                expect(order?.linkedTo, slug).toBeDefined();
                expect(
                    fx(
                        removeEffects(p, (e) => e.id === order?.linkedTo)
                            .participant
                    ).some((e) => e.granted)
                ).toBe(false);
            }

        expect(
            fx(cast('suggestion', 2, 1, 1, 'applyCondition')).some(
                (e) => e.granted
            )
        ).toBe(false);
    });

    it('suggestion presets are halt, flee and approach', () => {
        const [, choice] = effectsOf('suggestion');

        expect(choice.kind === 'chooseOne' && choice.options.length).toBe(3);
    });

    it('contagion: the chosen weakness lasts while poisoned does', () => {
        const p = cast('contagion', 5, 1, 0);

        const poison = fx(p).find((e) => e.cureSave);

        const weak = fx(p).find((e) => e.linkedTo);

        expect(poison?.cureSave?.ability).toBe('constitution');
        expect(weak?.linkedTo).toBe(poison?.id);
        expect(
            fx(removeEffects(p, (e) => e.id === poison?.id).participant).some(
                (e) => e.linkedTo
            )
        ).toBe(false);
    });

    it('aura-of-life: wards, max HP lock and a 1 HP revive for the unconscious only', () => {
        const [, lock, zone] = effectsOf('aura-of-life');

        expect(lock).toMatchObject({ flag: 'maxHpLock' });
        expect(zone.kind).toBe('anchoredZone');

        const turn =
            zone.kind === 'anchoredZone' ? zone.onTurnStart?.effects : [];

        expect(turn?.map((e) => e.kind)).toEqual(['flag', 'flag', 'when']);
    });
});
