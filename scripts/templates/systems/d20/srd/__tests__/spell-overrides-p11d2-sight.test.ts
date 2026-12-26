import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
    SpellResolutionSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 10);

const HALF = new Set(['mind-spike', 'phantasmal-killer']);

const resolutionOf = (slug: string) =>
    get(slug).resolution ?? {
        kind: 'save' as const,
        ability: 'wisdom' as const,
        onSuccess: HALF.has(slug) ? ('half' as const) : ('none' as const),
    };

const effectsOf = (slug: string) =>
    (get(slug)?.spellEffects ?? []) as SpellEffect[];

const cast = (
    slug: string,
    level: number,
    roll: number,
    option?: number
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
        id: `srd-2024_${slug}`,
        name: slug,
        level,
        groupId: null,
        definition: {
            dice: 4,
            dieSides: 8,
            cost: 'action',
            targeting: { kind: 'enemy' },
            resolution: resolutionOf(slug),
            effects: effectsOf(slug),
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

const SLUGS = [
    'fear',
    'eyebite',
    'irresistible-dance',
    'mind-spike',
    'arcanists-magic-aura',
    'glibness',
    'phantasmal-killer',
];

describe('p11d2 sight/action/reveal rows', () => {
    it('rows and resolutions satisfy the schema', () => {
        for (const slug of SLUGS) {
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);

            const res = get(slug).resolution;

            if (res)
                expect(SpellResolutionSchema.safeParse(res).success, slug).toBe(
                    true
                );
        }
    });

    it('fear: frightened saves only out of sight, flee grant is linked', () => {
        const p = cast('fear', 3, 1);

        const f = fx(p).find((e) =>
            e.effects.some((m) => m.type === 'frightened')
        );

        expect(f?.saveEnds).toMatchObject({
            ability: 'wisdom',
            when: 'noSightOfSource',
        });

        const flee = fx(p).find((e) => e.granted);

        expect(flee?.linkedTo).toBe(f?.id);
        expect(fx(cast('fear', 3, 20))).toEqual([]);
    });

    it('eyebite: Panicked ends out of sight at 60 ft and links the flee grant; Asleep wakes to an ally', () => {
        const panicked = cast('eyebite', 6, 1, 1);

        const f = fx(panicked).find((e) =>
            e.effects.some((m) => m.type === 'frightened')
        );

        expect(f).toMatchObject({ endsOn: ['outOfSight'], endsMinFeet: 60 });
        expect(fx(panicked).find((e) => e.granted)?.linkedTo).toBe(f?.id);

        const asleep = cast('eyebite', 6, 1, 0);

        expect(
            fx(asleep).find((e) =>
                e.effects.some((m) => m.type === 'unconscious')
            )?.endsOn
        ).toContain('allyHelp');
        expect(fx(asleep).some((e) => e.granted)).toBe(false);
    });

    it('eyebite: three retarget casts and an immunity after a passed save', () => {
        expect(
            effectsOf('eyebite').filter((e) => e.kind === 'grantCast')
        ).toHaveLength(3);

        const saved = cast('eyebite', 6, 20, 0);

        expect(
            fx(saved).some((e) =>
                e.abilityKey?.startsWith('core:save-immunity:')
            )
        ).toBe(true);
    });

    it('irresistible-dance: failure is action-bound with linked modifiers, success slows until turn end', () => {
        const failed = cast('irresistible-dance', 6, 1);

        const charm = fx(failed).find((e) =>
            e.effects.some((m) => m.type === 'charmed')
        );

        expect(charm?.saveEnds?.by).toBe('action');
        expect(
            fx(failed).filter((e) => e.linkedTo === charm?.id).length
        ).toBeGreaterThanOrEqual(4);

        const ok = cast('irresistible-dance', 6, 20);

        expect(fx(ok)).toHaveLength(1);
        expect(fx(ok)[0].expireAtTurnEnd).toBe(true);
    });

    it('phantasmal-killer: a failed save grants the debuff with the linked failed-save dot, success grants nothing', () => {
        const failed = cast('phantasmal-killer', 4, 1);

        const grant = fx(failed).find((e) => e.granted);

        expect(grant?.saveEnds?.ability).toBe('wisdom');

        const dot = fx(failed).find((e) => e.dotDamage);

        expect(dot).toMatchObject({ linkedTo: grant?.id });
        expect(dot?.dotDamage?.tick).toBe('failedSave');
        expect(
            fx(failed).some((e) =>
                e.effects.some((m) => m.type === 'frightened')
            )
        ).toBe(false);

        const ok = cast('phantasmal-killer', 4, 20);

        expect(fx(ok).some((e) => e.granted || e.dotDamage)).toBe(false);
    });

    it('mind-spike: the revealed flag is bound to the caster and only on a failed save', () => {
        const failed = cast('mind-spike', 2, 1);

        expect(
            fx(failed).some((e) =>
                e.abilityEffects?.some(
                    (a) =>
                        a.kind === 'flag' &&
                        a.flag === 'revealed' &&
                        a.to === 'grantSource'
                )
            )
        ).toBe(true);
        expect(fx(cast('mind-spike', 2, 20))).toEqual([]);
    });

    it('arcanists-magic-aura: Mask carries creatureTypeAs, False Aura is the last option', () => {
        const options = (
            effectsOf('arcanists-magic-aura')[0] as { options: SpellEffect[] }
        ).options;

        expect(options.length).toBeLessThanOrEqual(12);
        expect(options.at(-1)).toMatchObject({ kind: 'note' });

        const fey = options.findIndex(
            (o) => o.kind === 'flag' && (o as { type?: string }).type === 'fey'
        );

        const p = cast('arcanists-magic-aura', 2, 1, fey);

        expect(
            fx(p).some((e) =>
                e.abilityEffects?.some(
                    (a) =>
                        a.kind === 'flag' &&
                        a.flag === 'creatureTypeAs' &&
                        a.type === 'fey'
                )
            )
        ).toBe(true);
    });

    it('glibness: a self grant with a Charisma check floor of 15', () => {
        const grant = effectsOf('glibness').find(
            (e) => e.kind === 'grantAbility'
        ) as {
            ability: { effects: unknown[] };
        };

        expect(grant.ability.effects[0]).toMatchObject({
            kind: 'rollModifier',
            roll: 'check',
            mode: 'floor',
            min: 15,
            checkAbility: 'charisma',
        });
    });
});
