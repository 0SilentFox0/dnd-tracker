import { describe, expect, it } from 'vitest';

import { MONSTER_ACTION_OVERRIDES } from '../overrides/monster-actions';

import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

type Cond = {
    kind: string;
    condition?: string;
    escapeDc?: number;
    endsOn?: string[];
    breakable?: {
        ac: number;
        hp: number;
        vulnerable?: string[];
        immune?: string[];
    };
};

const restraint = (slug: string): Cond =>
    (MONSTER_ACTION_OVERRIDES[slug].spellEffects as Cond[]).find(
        (e) => e.condition === 'restrained'
    ) as Cond;

describe('destructible restraints', () => {
    it('giant spider web: AC 10, HP 5, fire-vulnerable', () => {
        expect(restraint('srd-2024_giant-spider_web').breakable).toEqual({
            ac: 10,
            hp: 5,
            vulnerable: ['fire'],
            immune: ['poison', 'psychic'],
        });
    });

    it('ettercap web is also bludgeoning-immune', () => {
        expect(
            restraint('srd-2024_ettercap_web-strand').breakable?.immune
        ).toContain('bludgeoning');
    });

    it('erinyes rope is RAW: AC 20, HP 90, ends with its source, no escape DC', () => {
        const rope = restraint('srd-2024_erinyes_entangling-rope');

        expect(rope.breakable).toMatchObject({ ac: 20, hp: 90 });
        expect(rope.endsOn).toEqual(['sourceDown']);
        expect(rope.escapeDc).toBeUndefined();
    });

    it('every effect parses', () => {
        for (const slug of [
            'srd-2024_giant-spider_web',
            'srd-2024_ettercap_web-strand',
            'srd-2024_erinyes_entangling-rope',
        ])
            for (const e of MONSTER_ACTION_OVERRIDES[slug].spellEffects ?? [])
                expect(SpellEffectSchema.safeParse(e).success).toBe(true);
    });
});

describe('wound and fling rows', () => {
    const effects = (slug: string) =>
        (MONSTER_ACTION_OVERRIDES[slug].spellEffects ?? []) as Array<
            Record<string, unknown>
        >;

    it('infernal tail: DC 17 Medicine stanch and a closes-on-heal grant', () => {
        const list = effects('srd-2024_horned-devil_infernal-tail');

        expect(list.find((e) => e.kind === 'dot')?.endCheck).toEqual({
            skill: 'medicine',
            dc: 17,
        });
        expect(JSON.stringify(list)).toContain('"event":"healed"');
    });

    it('kraken fling: grappled <= Large, 60 ft to a chosen cell, thrown even on a save', () => {
        const row = MONSTER_ACTION_OVERRIDES['srd-2024_kraken_fling'];

        expect(row.filter).toMatchObject({
            conditions: ['grappledByCaster'],
            sizes: { max: 'large' },
        });
        expect(effects('srd-2024_kraken_fling')[0]).toMatchObject({
            kind: 'push',
            feet: 60,
            mode: 'toCell',
            teleport: true,
            landNear: true,
        });
        expect(row.resolution?.onSuccessEffects).toHaveLength(1);
    });

    it('harpy repeats the save only for damage from other sources', () => {
        expect(JSON.stringify(effects('srd-2024_harpy_luring-song'))).toContain(
            '"actorIsGrantSource"'
        );
    });

    it('every effect parses', () => {
        for (const slug of [
            'srd-2024_horned-devil_infernal-tail',
            'srd-2024_kraken_fling',
            'srd-2024_harpy_luring-song',
        ])
            for (const e of MONSTER_ACTION_OVERRIDES[slug].spellEffects ?? [])
                expect(SpellEffectSchema.safeParse(e).success).toBe(true);
    });
});
