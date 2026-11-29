import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { SRD_DATA_DIR } from '../lib/source';

import { AbilitySchema } from '@/lib/utils/abilities/schema';

interface Row {
    slug: string;
    casting?: { trigger?: string; text?: string; reactionOn?: unknown };
    abilities?: Array<{
        id: string;
        name: string;
        trigger: Record<string, unknown>;
        effects: Array<Record<string, unknown>>;
    }>;
    spellcasting?: { spells: Array<{ spellId: string }> };
}

const read = (file: string): Row[] =>
    JSON.parse(fs.readFileSync(path.join(SRD_DATA_DIR, file), 'utf8'));

const spells = read('spells.json');

const units = read('units.json');

const spell = (slug: string) => spells.find((s) => s.slug === slug);

const ability = (unit: string, id: string) =>
    units
        .find((u) => u.slug === `srd-2024_${unit}`)
        ?.abilities?.find((a) => a.id === id);

describe('reaction data', () => {
    it('Shield and Hellish Rebuke carry reactionOn and keep the trigger text', () => {
        const shield = spell('srd-2024_shield')?.casting;

        const rebuke = spell('srd-2024_hellish-rebuke')?.casting;

        expect(shield?.reactionOn).toEqual({ on: 'hitAgainst' });
        expect(shield?.trigger).toMatch(/hit by an attack roll/);
        expect(shield?.text).toBe('reaction');
        expect(rebuke?.reactionOn).toEqual({ on: 'damageTaken' });
        expect(rebuke?.trigger).toMatch(/taking damage/);
        expect(rebuke?.text).toBe('reaction');
    });

    it.each([
        ['bandit-captain', 'parry', 'Parry', 2],
        ['erinyes', 'parry', 'Parry', 4],
        ['gladiator', 'parry', 'Parry', 3],
        ['knight', 'parry', 'Parry', 2],
        ['marilith', 'parry', 'Parry', 5],
        ['warrior-veteran', 'parry', 'Parry', 2],
        ['noble', 'parry', 'Parry', 2],
        ['pirate-captain', 'riposte', 'Riposte', 3],
    ])(
        '%s %s is a melee hitAgainst reaction with +%s AC',
        (unit, id, name, flat) => {
            const a = ability(unit, id);

            expect(a?.name).toBe(name);
            expect(a?.trigger).toEqual({
                event: 'reaction',
                on: 'hitAgainst',
                attackKind: 'melee',
            });
            expect(a?.effects).toEqual([
                { kind: 'modifyStat', stat: 'armor', flat },
            ]);
        }
    );

    it('Shield Guardian protects an ally within 5 ft', () => {
        const a = ability('shield-guardian', 'protection');

        expect(a?.trigger).toEqual({
            event: 'reaction',
            on: 'hitAgainst',
            whose: 'ally',
            rangeFt: 5,
        });
        expect(a?.effects).toEqual([
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: 5,
                target: 'eventTarget',
            },
        ]);
    });

    it('Mummy Lord Whirlwind of Sand is a hitAgainst reaction with +2 AC', () => {
        const a = ability('mummy-lord', 'whirlwind-of-sand');

        expect(a?.trigger).toEqual({ event: 'reaction', on: 'hitAgainst' });
        expect(a?.effects[0]).toEqual({
            kind: 'modifyStat',
            stat: 'armor',
            flat: 2,
        });
        expect(a?.effects[1].kind).toBe('note');
    });

    it('Black Pudding no longer carries a Parry name', () => {
        const names = units
            .find((u) => u.slug === 'srd-2024_black-pudding')
            ?.abilities?.map((a) => a.name);

        expect(names).not.toContain('Parry (Reaction)');
        expect(
            ability('black-pudding', 'black-pudding-split')?.effects
        ).toEqual([{ kind: 'note', text: 'Split (Reaction)' }]);
        expect(ability('black-pudding', 'black-pudding-split')?.name).toBe(
            'Split (Reaction)'
        );
    });

    it('Mage, Archmage and Lich grant Shield', () => {
        for (const slug of ['mage', 'archmage', 'lich'])
            expect(
                units
                    .find((u) => u.slug === `srd-2024_${slug}`)
                    ?.spellcasting?.spells.map((s) => s.spellId),
                slug
            ).toContain('Shield');
    });

    it('every reaction ability passes AbilitySchema', () => {
        for (const u of units)
            for (const a of u.abilities ?? [])
                if (a.trigger.event === 'reaction')
                    expect(AbilitySchema.safeParse(a).success, a.id).toBe(true);
    });

    it("Goliath Storm's Thunder is a 60 ft damageTaken reaction", () => {
        const raw = fs.readFileSync(
            path.join(SRD_DATA_DIR, 'races.json'),
            'utf8'
        );

        const found: unknown[] = [];

        JSON.parse(raw, (k, v) => {
            if (v && typeof v === 'object' && v.id === 'storm-s-thunder')
                found.push(v);

            return v;
        });

        expect(found).toHaveLength(1);
        expect(found[0]).toMatchObject({
            trigger: { event: 'reaction', on: 'damageTaken', rangeFt: 60 },
            effects: [{ kind: 'dealDamage', target: 'eventActor' }],
        });
    });
});
