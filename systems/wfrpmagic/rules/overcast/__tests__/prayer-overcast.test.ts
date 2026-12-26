import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import type {
    CastTargeting,
    SpellMagic,
} from '@/lib/utils/spells/model/schema';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { wfrpCastTest } from '@/systems/wfrpmagic/rules/cast-test';
import { wfrpDeclaredExtension } from '@/systems/wfrpmagic/rules/cast-test/targets';
import { prayerDeclared, prayerExtension } from '@/systems/wfrpmagic/rules/overcast/prayer-overcast';

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const touch = { kind: 'ally', range: 5 } as CastTargeting;

const ranged = { kind: 'ally', range: 18 } as CastTargeting;

const self = { kind: 'self' } as CastTargeting;

const system = (input: Parameters<typeof FORTUNE_INPUT.write>[0]) =>
    FORTUNE_INPUT.write(input);

const pray = (
    roll: number,
    kind: SpellMagic['kind'],
    targeting: CastTargeting,
    input?: Parameters<typeof FORTUNE_INPUT.write>[0]
) =>
    wfrpCastTest({
        caster: caster({ base: { fel: 45 } }),
        spell: { id: 's', name: 'P', level: 1 } as CastTestCtx['spell'],
        magic: { cn: 0, kind, overcast: null } as SpellMagic,
        rules: canon,
        rng: mulberry32(1),
        presetRoll: roll,
        targeting,
        ...(input && { system: system(input) }),
    });

describe('prayerDeclared', () => {
    it('blessing: 18 ft per range step, a target and 6 rounds per step', () => {
        expect(
            prayerDeclared(
                'blessing',
                { rangeYards: 2, targets: 1, durationRounds: 1 },
                ranged
            )
        ).toEqual({ rangeAddFt: 36, extraTargets: 1, durationAddRounds: 6 });
    });

    it('miracle: multiplies range, duration and the target count', () => {
        const t = { kind: 'area', side: 'ally', maxTargets: 1, range: 30 };

        expect(
            prayerDeclared(
                'miracle',
                { rangeYards: 1, targets: 2, durationRounds: 2 },
                t as CastTargeting
            )
        ).toEqual({ rangeMul: 2, extraTargets: 2, durationMul: 3 });
    });

    it('self spells widen neither range nor targets; a miracle without range keeps its reach', () => {
        expect(
            prayerDeclared('blessing', { rangeYards: 1, targets: 1 }, self)
        ).toBeUndefined();
        expect(
            prayerDeclared('miracle', { rangeYards: 1 }, {
                kind: 'ally',
            } as CastTargeting)
        ).toBeUndefined();
        expect(
            prayerDeclared('miracle', { durationRounds: 1 }, self)
        ).toEqual({ durationMul: 2 });
    });

    it('other kinds have no prayer overcast', () => {
        expect(
            prayerDeclared('arcane', { targets: 1 }, ranged)
        ).toBeUndefined();
    });
});

describe('prayerExtension', () => {
    it('the budget funds targets, then range, then duration', () => {
        const input = {
            kind: 'none' as const,
            prayer: { rangeYards: 2, targets: 1, durationRounds: 1 },
        };

        expect(prayerExtension('blessing', 2, input, ranged)).toEqual({
            extraTargets: 1,
            rangeAddFt: 18,
        });
        expect(prayerExtension('blessing', 1, input, ranged)).toEqual({
            extraTargets: 1,
        });
    });

    it('without a prayer split every step goes to the blessing dimension, range by default', () => {
        expect(
            prayerExtension('blessing', 2, undefined, touch)
        ).toEqual({ rangeAddFt: 36 });
        expect(
            prayerExtension(
                'blessing',
                1,
                { kind: 'none', blessing: 'durationRounds' },
                touch
            )
        ).toEqual({ durationAddRounds: 6 });
    });
});

describe('prayer casts', () => {
    it('SL 4 with two range steps reaches 36 ft from a touch blessing', () => {
        const r = pray(5, 'blessing', touch, {
            kind: 'none',
            prayer: { rangeYards: 2 },
        });

        expect(r.extension).toEqual({ rangeAddFt: 36 });
    });

    it('SL 2 pays one target step; SL 1 pays none', () => {
        const input = { kind: 'none' as const, prayer: { targets: 1 } };

        expect(pray(25, 'blessing', ranged, input).extension).toEqual({
            extraTargets: 1,
        });
        expect(pray(35, 'blessing', ranged, input).extension).toBeUndefined();
    });

    it('SL 3 with one duration step adds 6 rounds', () => {
        expect(
            pray(15, 'blessing', ranged, {
                kind: 'none',
                prayer: { durationRounds: 1 },
            }).extension
        ).toEqual({ durationAddRounds: 6 });
    });

    it('a miracle takes extra targets in multiples of its base', () => {
        const t = {
            kind: 'area',
            side: 'ally',
            maxTargets: 1,
            range: 30,
        } as CastTargeting;

        expect(
            pray(5, 'miracle', t, { kind: 'none', prayer: { targets: 2 } })
                .extension
        ).toEqual({ extraTargets: 2 });
    });

    it('a self miracle gets no extension from range or target steps', () => {
        expect(
            pray(5, 'miracle', self, {
                kind: 'none',
                prayer: { rangeYards: 2, targets: 2 },
            }).extension
        ).toBeUndefined();
    });

    it('an old request (no prayer, no blessing) only widens range, and not below SL 2', () => {
        expect(pray(35, 'blessing', ranged).extension).toBeUndefined();
        expect(pray(25, 'blessing', ranged).extension).toEqual({
            rangeAddFt: 18,
        });
    });
});

describe('wfrpDeclaredExtension for prayers', () => {
    const magic = { cn: 0, kind: 'blessing' } as SpellMagic;

    it('is the whole declared split, before the roll', () => {
        expect(
            wfrpDeclaredExtension({
                system: system({ kind: 'none', prayer: { rangeYards: 2 } }),
                magic,
                rules: canon,
                targeting: touch,
            })
        ).toEqual({ rangeAddFt: 36 });
    });

    it('is absent without a prayer split', () => {
        expect(
            wfrpDeclaredExtension({ magic, rules: canon, targeting: touch })
        ).toBeUndefined();
    });
});
