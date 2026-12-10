import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

interface Row {
    slug: string;
    executionMode?: string;
    targeting?: { kind: string };
    casting: { magic: { attribute?: Record<string, unknown> } };
    spellEffects: Record<string, unknown>[];
}

const spells: Row[] = JSON.parse(
    fs.readFileSync(
        path.join(process.cwd(), 'data/templates/grim-d100/spells.json'),
        'utf8'
    )
);

const row = (slug: string) => spells.find((s) => s.slug === slug) as Row;

describe('grim-d100 P12 D7 spells', () => {
    it('bone-binding lets the caster pick skeletons or corpses with one count formula', () => {
        const [choice] = row('bone-binding').spellEffects;

        const options = choice.options as Record<string, unknown>[];

        expect(options.map((o) => o.unitId)).toEqual([
            'mire-skeleton',
            'barrow-shambler',
        ]);
        expect(new Set(options.map((o) => JSON.stringify(o.count))).size).toBe(1);
    });

    it.each(['scout-sight', 'prowler-sight'])(
        '%s is native and blinds the caster for FB rounds',
        (slug) => {
            const r = row(slug);

            expect(r.executionMode).toBeUndefined();
            expect(r.targeting).toEqual({ kind: 'self' });
            expect(r.spellEffects[0].kind).toBe('remoteSensor');
            expect(r.casting.magic.attribute).toEqual({
                condition: 'blinded',
                levels: 1,
                rounds: { formula: 'fb' },
                lock: true,
            });
        }
    );

    it('draw-the-poison charges the caster for cured diseases too', () => {
        const ailment = row('draw-the-poison').spellEffects.find(
            (e) => e.kind === 'wfrpAilment'
        );

        expect(ailment?.casterCost).toEqual({ damage: '1d10', per: 'item' });
    });

    it('hearth-cheer is a native self grant with both-side auras', () => {
        const r = row('hearth-cheer');

        expect(r.executionMode).toBeUndefined();

        const [grant] = r.spellEffects as {
            target: string;
            duration: unknown;
            ability: { effects: { kind: string; target: string }[] };
        }[];

        expect(grant.target).toBe('self');
        expect(grant.duration).toEqual({ rounds: { formula: 'wpb*6' } });
        expect(
            grant.ability.effects.map((e) => `${e.kind}:${e.target}`)
        ).toEqual([
            'wfrpTestMod:allAllies',
            'wfrpTestMod:allEnemies',
            'flag:allAllies',
            'flag:allEnemies',
        ]);
    });
});
