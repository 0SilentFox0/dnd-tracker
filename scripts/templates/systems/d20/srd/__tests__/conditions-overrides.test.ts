import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { SRD_DATA_DIR } from '../lib/source';

import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

interface Effect {
    kind: string;
    condition?: string;
    escapeDc?: unknown;
    escape?: { dc: number };
    then?: Effect[];
    breakOnDamageFrom?: string;
    breakable?: { ac: number; hp: number };
    endsOn?: string[];
    saveEnds?: {
        tally?: {
            successes: number;
            failures: number;
            onFail?: { condition: string }[];
        };
    };
}
interface SpellRow {
    slug: string;
    spellEffects?: Effect[];
}
interface UnitRow {
    abilities?: {
        id: string;
        description?: string;
        limits?: {
            perTurn?: number;
            perRound?: number;
            legendaryCost?: number;
        };
    }[];
}

const read = <T>(file: string): T[] =>
    JSON.parse(fs.readFileSync(path.join(SRD_DATA_DIR, file), 'utf8'));

const spells = read<SpellRow>('spells.json');

const units = read<UnitRow>('units.json');

const flatten = (effects: Effect[]): Effect[] =>
    effects.flatMap((e) => [e, ...flatten(e.then ?? [])]);

const effectsOf = (slug: string): Effect[] =>
    flatten(spells.find((s) => s.slug === slug)?.spellEffects ?? []);

const cond = (slug: string, condition: string) =>
    effectsOf(slug).find(
        (e) => e.kind === 'applyCondition' && e.condition === condition
    );

const topLevelCond = (slug: string, condition: string) =>
    (spells.find((s) => s.slug === slug)?.spellEffects ?? []).find(
        (e) => e.kind === 'applyCondition' && e.condition === condition
    );

describe('part 7a condition data', () => {
    it('legendary "cannot repeat until next turn" actions use perTurn', () => {
        const legendary = units
            .flatMap((u) => u.abilities ?? [])
            .filter((a) => a.limits?.legendaryCost);

        const cooled = legendary.filter((a) =>
            /can't take this action again until the start of its next turn/i.test(
                a.description ?? ''
            )
        );

        expect(cooled.length).toBeGreaterThan(0);
        for (const a of cooled) {
            expect(a.limits?.perTurn).toBe(1);
            expect(a.limits?.perRound).toBeUndefined();
        }
    });

    it.each(['charm-person', 'charm-monster', 'animal-friendship'])(
        '%s breaks on source-side damage',
        (id) => {
            expect(cond(`srd-2024_${id}`, 'charmed')).toMatchObject({
                breakOnDamageFrom: 'sourceSide',
            });
        }
    );

    it('flesh to stone and contagion carry a 3/3 tally', () => {
        const fts = cond('srd-2024_flesh-to-stone', 'restrained');

        expect(fts?.saveEnds?.tally?.onFail?.[0].condition).toBe('petrified');

        const con = cond('srd-2024_contagion', 'poisoned');

        expect(con?.saveEnds?.tally).toMatchObject({
            successes: 3,
            failures: 3,
        });
    });

    it('fixed escape DCs come from the stat block text', () => {
        expect(
            cond('srd-2024_constrictor-snake_constrict', 'grappled')?.escapeDc
        ).toBe(12);
        expect(cond('srd-2024_behir_constrict', 'grappled')?.escapeDc).toBe(16);
        expect(
            flatten(
                spells.find((r) => r.slug === 'srd-2024_water-elemental_whelm')
                    ?.spellEffects ?? []
            ).find((e) => e.kind === 'leaveMap')?.escape?.dc
        ).toBe(14);

        expect(
            cond('srd-2024_erinyes_entangling-rope', 'restrained')?.breakable
        ).toMatchObject({ ac: 20, hp: 90 });
    });

    it('caster-DC escape stays true on restraint spells', () => {
        for (const id of ['entangle', 'web', 'black-tentacles']) {
            expect(cond(`srd-2024_${id}`, 'restrained')?.escapeDc).toBe(true);
        }
    });

    it('nightmare deals damage only, no unconditional unconscious', () => {
        expect(
            topLevelCond('srd-2024_incubus_nightmare-recharge-6', 'unconscious')
        ).toBeUndefined();
    });

    it.each([
        'srd-2024_fear',
        'srd-2024_mummy_dreadful-glare',
        'srd-2024_ghost_horrific-visage',
    ])('%s applies frightened', (slug) => {
        expect(cond(slug, 'frightened')).toBeDefined();
    });

    it('changed effects pass SpellEffectSchema', () => {
        const slugs = [
            'srd-2024_charm-person',
            'srd-2024_charm-monster',
            'srd-2024_animal-friendship',
            'srd-2024_flesh-to-stone',
            'srd-2024_contagion',
            'srd-2024_behir_constrict',
            'srd-2024_erinyes_entangling-rope',
            'srd-2024_incubus_nightmare-recharge-6',
        ];

        for (const slug of slugs) {
            for (const e of effectsOf(slug)) {
                expect(SpellEffectSchema.safeParse(e).success).toBe(true);
            }
        }
    });
});
