import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { SRD_DATA_DIR } from '../lib/source';

import {
    SpellEffectSchema,
    SpellResolutionSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/schema';

interface Effect {
    kind: string;
    [key: string]: unknown;
}
interface Row {
    slug: string;
    spellEffects?: Effect[];
    targeting: { filter?: Record<string, unknown>; [k: string]: unknown };
    resolution: Record<string, unknown>;
}

const spells: Row[] = JSON.parse(
    fs.readFileSync(path.join(SRD_DATA_DIR, 'spells.json'), 'utf8')
);

const row = (slug: string) => {
    const found = spells.find((s) => s.slug === `srd-2024_${slug}`);

    if (!found) throw new Error(slug);

    return found;
};

const effectsOf = (slug: string) => row(slug).spellEffects ?? [];

const json = (v: unknown) => JSON.stringify(v);

const TOUCHED = [
    'behir_swallow',
    'kraken_swallow',
    'purple-worm_swallow',
    'remorhaz_swallow',
    'tarrasque_swallow',
    'behir_constrict',
    'water-elemental_whelm',
    'ghost_horrific-visage',
    'pseudodragon_sting',
    'sleep',
    'brass-dragon-wyrmling_sleep-breath',
    'blight',
    'protection-from-evil-and-good',
    'vicious-mockery',
    'mummy_dreadful-glare',
    'vampire_bite-bat-or-vampire-form-only',
];

describe('part 4 filter data', () => {
    it('every touched row validates', () => {
        for (const slug of TOUCHED) {
            const r = row(slug);

            expect(
                SpellTargetingSchema.safeParse(r.targeting).success,
                slug
            ).toBe(true);
            expect(
                SpellResolutionSchema.safeParse(r.resolution).success,
                slug
            ).toBe(true);

            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
        }
    });

    it.each(['behir', 'kraken', 'purple-worm', 'remorhaz', 'tarrasque'])(
        '%s swallow targets only creatures grappled by the caster',
        (name) => {
            const filter = row(`${name}_swallow`).targeting.filter;

            expect(filter?.conditions).toEqual(['grappledByCaster']);
        }
    );

    it('large-or-smaller swallows carry a size cap, the kraken gates the swallow effects instead', () => {
        expect(row('behir_swallow').targeting.filter?.sizes).toEqual({
            max: 'large',
        });
        expect(row('tarrasque_swallow').targeting.filter?.sizes).toEqual({
            max: 'large',
        });
        expect(row('kraken_swallow').targeting.filter?.sizes).toBeUndefined();
        expect(
            effectsOf('kraken_swallow').some(
                (e) => e.kind === 'when' && json(e.if).includes('"targetSize"')
            )
        ).toBe(true);
    });

    it('constrict caps the target size', () => {
        expect(row('behir_constrict').targeting.filter?.sizes).toEqual({
            max: 'large',
        });
        expect(row('couatl_constrict').targeting.filter?.sizes).toEqual({
            max: 'medium',
        });
    });

    it('whelm gates the grapple on target size', () => {
        const gated = effectsOf('water-elemental_whelm').find(
            (e) => e.kind === 'when'
        );

        expect(gated?.if).toMatchObject({ type: 'targetSize', max: 'large' });
        expect(json(gated?.then)).toContain('grappled');
    });

    it('horrific visage excludes undead, needs sight and grants 24h immunity', () => {
        const r = row('ghost_horrific-visage');

        expect(r.targeting.filter).toEqual({
            excludeCreatureTypes: ['undead'],
            requiresLineOfSight: true,
        });
        expect(r.resolution.immunityAfterSave).toEqual({ hours: 24 });
    });

    it('fear actions grant save immunity', () => {
        expect(
            row('mummy_dreadful-glare').resolution.immunityAfterSave
        ).toEqual({
            hours: 24,
        });
    });

    it('pseudodragon branches on failing by 5 or more', () => {
        const gated = effectsOf('pseudodragon_sting').find(
            (e) => e.kind === 'when'
        );

        expect(gated?.if).toEqual({
            type: 'saveResult',
            result: 'fail',
            byAtLeast: 5,
        });
        expect(json(gated?.then)).toContain('unconscious');
    });

    it.each(['sleep', 'brass-dragon-wyrmling_sleep-breath'])(
        '%s knocks out on the second failed save',
        (slug) => {
            const e = effectsOf(slug)[0] as { saveEnds?: { tally?: unknown } };

            expect(e.saveEnds?.tally).toMatchObject({
                successes: 1,
                failures: 1,
                onFail: [{ condition: 'unconscious' }],
            });
        }
    );

    it('blight gives plants a worse save', () => {
        expect(row('blight').resolution.saveModeIf).toEqual([
            {
                if: { type: 'targetCreatureType', types: ['plant'] },
                mode: 'disadvantage',
            },
        ]);
    });

    it('protection from evil and good names six creature types', () => {
        const flag = effectsOf('protection-from-evil-and-good')[0] as {
            vsCreatureTypes?: string[];
        };

        expect(flag.vsCreatureTypes).toHaveLength(6);
    });

    it('vicious mockery is consumed by the target own attack', () => {
        expect(
            effectsOf('vicious-mockery').find((e) => e.flag === 'disadvantage')
        ).toMatchObject({ consumeOn: 'ownAttack' });
    });

    it('vampire bite needs a grappled, incapacitated or restrained target', () => {
        expect(
            row('vampire_bite-bat-or-vampire-form-only').targeting.filter
                ?.conditions
        ).toEqual(['grappledByCaster', 'incapacitated', 'restrained']);
    });

    it('untouched rows keep their shape', () => {
        expect(row('grease').resolution).not.toHaveProperty(
            'immunityAfterSave'
        );
        expect(row('fireball').targeting).not.toHaveProperty('filter');
    });
});
