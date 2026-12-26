import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { freezeCastValues } from '@/lib/utils/abilities/engine/core/formula/cast-values';

interface Ability {
    effects: Record<string, unknown>[];
}

interface Unit {
    slug: string;
    abilities: Ability[];
}

interface Spell {
    slug: string;
    targeting: Record<string, unknown>;
    spellEffects: Record<string, unknown>[];
}

const read = <T>(file: string): T[] =>
    JSON.parse(
        fs.readFileSync(
            path.join(process.cwd(), 'data/templates/grim-d100', file),
            'utf8'
        )
    );

const units = read<Unit>('units.json');

const spells = read<Spell>('spells.json');

const effectsOf = (slug: string) =>
    units.find((u) => u.slug === slug)?.abilities.flatMap((a) => a.effects) ??
    [];

const spell = (slug: string) => spells.find((s) => s.slug === slug) as Spell;

describe('11b-2 summon units and rows', () => {
    it('shadow-steed sees in the dark, frightens, feels no pain and wards', () => {
        const e = effectsOf('shadow-steed');

        expect(e).toContainEqual(
            expect.objectContaining({ flag: 'sense', sense: 'darkvision' })
        );
        expect(e).toContainEqual(
            expect.objectContaining({ psychology: 'fear', value: 1 })
        );
        expect(e).toContainEqual(
            expect.objectContaining({ kind: 'wfrpCreature', trait: 'painless' })
        );
        expect(e).toContainEqual({ kind: 'wfrpWard', value: 9 });
        expect(e).toContainEqual(
            expect.objectContaining({ kind: 'wfrpAttack', magical: true })
        );
    });

    it('white-wolf frenzies, is large and bites with a magical +6', () => {
        const e = effectsOf('white-wolf');

        expect(e).toContainEqual({ kind: 'wfrpPassion', passion: 'frenzy' });
        expect(e).toContainEqual({ kind: 'wfrpSize', size: 'large' });
        expect(e).toContainEqual(
            expect.objectContaining({
                attack: 'bite',
                damage: 6,
                magical: true,
            })
        );
    });

    it('night-mount and pack-howl call the new units', () => {
        expect(spell('night-mount').spellEffects[0].unitId).toBe(
            'shadow-steed'
        );
        expect(spell('pack-howl').spellEffects[0].unitId).toBe('white-wolf');
    });

    it('crawling-plague lands a swarm by each enemy target for WPB rounds', () => {
        const s = spell('crawling-plague');

        expect(s.targeting).toMatchObject({ kind: 'area', side: 'enemy' });
        expect(s.spellEffects[0]).toMatchObject({
            kind: 'summon',
            at: 'target',
            duration: { rounds: { formula: 'wpb' } },
        });
    });

    it('wild-ally lasts Fellowship-bonus minutes (6 rounds each)', () => {
        for (const o of spell('wild-ally').spellEffects[0]
            .options as Record<string, unknown>[])
            expect(o.duration).toEqual({ rounds: { formula: 'fb*6' } });
    });

    it('fickle-gift grants a borrowed spell', () => {
        expect(spell('fickle-gift').spellEffects[0]).toMatchObject({
            kind: 'grantSpell',
        });
    });

    it('bone-binding raises (wpb + sl) * (1 + floor(sl / 2)) bodies, frozen at cast', () => {
        const [choice] = spell('bone-binding').spellEffects as unknown as {
            options: Record<string, unknown>[];
        }[];

        for (const option of choice.options) {
            const frozen = freezeCastValues(option, { wpb: 3, sl: 4 });

            expect(frozen.count).toBe(21);
        }
    });
});
