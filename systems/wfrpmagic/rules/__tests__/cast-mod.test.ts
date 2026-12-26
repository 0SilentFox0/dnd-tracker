import { describe, expect, it } from 'vitest';

import { caster } from './fixtures';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpCastTest } from '@/systems/wfrpmagic/rules/cast-test';
import { wfrpDispel } from '@/systems/wfrpmagic/rules/dispel/dispel';
import type { BattleParticipant } from '@/types/battle';

const withEffects = (
    p: BattleParticipant,
    id: string,
    at: { x: number; y: number } | undefined,
    ...effects: object[]
): BattleParticipant => ({
    ...p,
    basicInfo: { ...p.basicInfo, id },
    battleData: {
        ...p.battleData,
        ...(at && { position: at }),
        resolvedAbilities: effects.map((e, i) =>
            resolved({
                id: `a${i}`,
                trigger: { event: 'passive' },
                effects: [e],
            } as never)
        ),
    },
});

const spell = {
    id: 's',
    name: 'Bolt',
    level: 1,
    groupId: null,
    definition: {},
} as unknown as CastTestCtx['spell'];

const castSl = (me: BattleParticipant, extra: Partial<CastTestCtx> = {}) =>
    wfrpCastTest({
        caster: me,
        spell,
        magic: { cn: 2, kind: 'arcane', overcast: null },
        rules: WFRP_RULES,
        rng: mulberry32(1),
        presetRoll: 30,
        ...extra,
    }).margin;

const cast = (sl: number, direction: string, target?: string) => ({
    kind: 'wfrpCastMod',
    direction,
    sl,
    ...(target && { target }),
});

describe('wfrpCastMod', () => {
    const base = withEffects(caster(), 'c', undefined);

    it('outgoing adds to the own cast', () => {
        const mod = withEffects(caster(), 'c', undefined, cast(1, 'outgoing'));

        expect(castSl(mod)).toBe(castSl(base) + 1);
    });

    it('incoming on a target cell lowers the cast, off the cells it does nothing', () => {
        const ward = withEffects(
            caster(),
            'w',
            { x: 3, y: 3 },
            cast(-2, 'incoming')
        );

        const ctx = (at: { x: number; y: number }) => ({
            participants: [base, ward],
            targets: [at],
        });

        expect(castSl(base, ctx({ x: 3, y: 3 }))).toBe(castSl(base) - 2);
        expect(castSl(base, ctx({ x: 4, y: 3 }))).toBe(castSl(base));
    });

    it('wards in the area do not stack: the strongest incoming applies once', () => {
        const wards = [
            withEffects(caster(), 'w1', { x: 3, y: 3 }, cast(-2, 'incoming')),
            withEffects(caster(), 'w2', { x: 4, y: 3 }, cast(-2, 'incoming')),
        ];

        const ctx = {
            participants: [base, ...wards],
            targets: [
                { x: 3, y: 3 },
                { x: 4, y: 3 },
            ],
        };

        expect(castSl(base, ctx)).toBe(castSl(base) - 2);
    });

    it('occupants (token footprints, template cells) decide the ward, not the aimed cell', () => {
        const ward = withEffects(
            caster(),
            'w',
            { x: 3, y: 3 },
            cast(-2, 'incoming')
        );

        const ctx = (occupants: string[]) => ({
            participants: [base, ward],
            targets: [{ x: 9, y: 9 }],
            occupants,
        });

        expect(castSl(base, ctx(['w']))).toBe(castSl(base) - 2);
        expect(castSl(base, ctx([]))).toBe(castSl(base));
    });

    it('an ally aura test mod is seen once participants are passed', () => {
        const ally = withEffects(caster(), 'a', undefined, {
            kind: 'wfrpTestMod',
            test: 'language',
            sl: 1,
            target: 'allAllies',
        });

        expect(castSl(base, { participants: [base, ally] })).toBe(
            castSl(base) + 1
        );
    });

    it('without participants the result matches the caster-only path', () => {
        expect(castSl(base, { participants: [base] })).toBe(castSl(base));
    });

    it('dispel adds to the dispelling test', () => {
        const rules = RulesetSchema.parse({
            ...WFRP_RULES,
            edition: { preset: 'canon5e' },
        });

        const run = (d: BattleParticipant) =>
            wfrpDispel({
                dispeller: d,
                caster: base,
                spellName: 'Bolt',
                castSl: 0,
                rules,
                rng: mulberry32(1),
                presetRoll: 30,
            }).sl;

        const boosted = withEffects(caster(), 'd', undefined, cast(2, 'dispel'));

        expect(run(boosted)).toBe((run(base) ?? 0) + 2);
    });
});

describe('wfrpCastMod rangeFt aura (spellward-shout)', () => {
    const map = { cols: 40, rows: 40, background: null, opacity: 0.3 };

    const base = withEffects(caster(), 'c', undefined);

    const shout = withEffects(caster(), 'w', { x: 10, y: 10 }, {
        ...cast(-2, 'incoming'),
        rangeFt: 15,
    });

    const ally = (x: number) =>
        withEffects(caster(), 'a', { x, y: 10 });

    const run = (occupants: string[], at: number, withMap = true) =>
        castSl(base, {
            participants: [base, shout, ally(at)],
            occupants,
            targets: [{ x: at, y: 10 }],
            ...(withMap && { map }),
        });

    const plain = castSl(base);

    it('lowers a cast aimed at someone within the aura range of the bearer', () => {
        expect(run(['a'], 12)).toBe(plain - 2);
    });

    it('does nothing for a target beyond the range', () => {
        expect(run(['a'], 20)).toBe(plain);
    });

    it('covers the bearer itself, with or without a map', () => {
        const ctx = {
            participants: [base, shout],
            occupants: ['w'],
            targets: [{ x: 10, y: 10 }],
        };

        expect(castSl(base, ctx)).toBe(plain - 2);
        expect(castSl(base, { ...ctx, map })).toBe(plain - 2);
    });

    it('without a map reaches only the bearer, not a neighbour', () => {
        expect(run(['a'], 11, false)).toBe(plain);
    });

    it('an aimed ground cell near the bearer counts', () => {
        expect(
            castSl(base, {
                participants: [base, shout],
                targets: [{ x: 12, y: 10 }],
                occupants: [],
                map,
            })
        ).toBe(plain - 2);
    });
});

