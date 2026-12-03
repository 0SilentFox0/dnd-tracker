import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
    SpellEffectSchema,
    SpellZoneSchema,
} from '@/lib/utils/spells/model/schema';

const srd = JSON.parse(
    readFileSync('data/templates/srd-5.2/spells.json', 'utf8')
) as {
    name: string;
    targeting: { zone?: unknown };
    spellEffects: unknown[];
}[];

const spell = (name: string) => srd.find((s) => s.name === name)!;

const trigger = {
    effects: [{ kind: 'dealDamage', amount: '1d6', damageType: 'fire' }],
};

describe('zone schema 8a', () => {
    it('parses every new zone field', () => {
        const r = SpellZoneSchema.safeParse({
            rounds: 10,
            move: { feet: 10, by: 'bonusAction' },
            onTurnEnd: trigger,
            onRound: [{ round: 2, ...trigger }],
            onMove: { perFeet: 5, ...trigger },
            hidden: true,
            consumeOnFire: true,
            suppress: 'magic',
        });

        expect(r.success).toBe(true);
    });

    it('parses barrier with tags', () => {
        const r = SpellZoneSchema.safeParse({
            rounds: 10,
            barrier: { blocks: 'both', who: { tags: ['undead'] } },
        });

        expect(r.success).toBe(true);
    });

    it('parses a zone without rounds', () => {
        expect(SpellZoneSchema.safeParse({ hidden: true }).success).toBe(true);
    });

    it('rejects barrier together with move', () => {
        const r = SpellZoneSchema.safeParse({
            rounds: 10,
            move: { feet: 10, by: 'drift' },
            barrier: { blocks: 'enter', who: 'all' },
        });

        expect(r.success).toBe(false);
        expect(JSON.stringify(r.error?.issues)).toContain(
            'spells.zone.barrierMove'
        );
    });

    it('rejects more than ten onRound entries', () => {
        const onRound = Array.from({ length: 11 }, (_, i) => ({
            round: i + 1,
            ...trigger,
        }));

        expect(SpellZoneSchema.safeParse({ rounds: 5, onRound }).success).toBe(
            false
        );
    });

    it.each(['Cloudkill', 'Spike Growth'])('still parses %s', (name) => {
        const zone = spell(name).targeting.zone;

        expect(SpellZoneSchema.safeParse(zone).success).toBe(true);
    });

    it('still parses Antimagic Field effects', () => {
        for (const e of spell('Antimagic Field').spellEffects) {
            expect(SpellEffectSchema.safeParse(e).success).toBe(true);
        }
    });
});

describe('createTerrain 8a', () => {
    const wall = {
        kind: 'createTerrain',
        terrain: 'wall',
        shape: 'ring',
        cells: 10,
        rounds: 10,
        radiusFeet: 10,
    };

    it('parses ring with segment and cover', () => {
        const r = SpellEffectSchema.safeParse({
            ...wall,
            blocksSight: true,
            blocksFire: true,
            cover: 'threeQuarters',
            segment: {
                feet: 10,
                ac: 15,
                hp: { formula: '5*level' },
                immune: ['poison'],
            },
        });

        expect(r.success).toBe(true);
    });

    it('rejects ring or dome without radiusFeet', () => {
        const { radiusFeet: _r, ...noRadius } = wall;

        expect(SpellEffectSchema.safeParse(noRadius).success).toBe(false);
        expect(
            SpellEffectSchema.safeParse({ ...noRadius, shape: 'dome' }).success
        ).toBe(false);
    });

    it('keeps old cell/line terrain valid', () => {
        expect(
            SpellEffectSchema.safeParse({
                kind: 'createTerrain',
                terrain: 'difficult',
                shape: 'line',
                cells: 4,
                rounds: 3,
            }).success
        ).toBe(true);
    });

    it('parses anchoredZone suppress and suppressConditions', () => {
        expect(
            SpellEffectSchema.safeParse({
                kind: 'anchoredZone',
                radiusFeet: 10,
                side: 'all',
                suppress: 'magic',
                duration: { rounds: 10 },
            }).success
        ).toBe(true);
        expect(
            SpellEffectSchema.safeParse({
                kind: 'suppressConditions',
                conditions: ['charmed', 'frightened'],
                rounds: 10,
            }).success
        ).toBe(true);
    });
});
