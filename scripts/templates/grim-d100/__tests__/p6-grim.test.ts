import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';

import { WFRP_ROW_KINDS, type WfrpData } from '@/scripts/templates/systems/wfrp/common';
import { wfrpIssues } from '@/scripts/templates/systems/wfrp/validate';

const read = (name: string) =>
    JSON.parse(
        fs.readFileSync(`data/templates/grim-d100/${name}.json`, 'utf8')
    ) as Array<Record<string, any>>;

const feats = read('feats');

const spells = read('spells');

const feat = (slug: string) => feats.find((f) => f.slug === slug)!;

const spell = (slug: string) => spells.find((s) => s.slug === slug)!;

const effectsOf = (row: Record<string, any>) =>
    (row.abilities ?? []).flatMap((a: any) => a.effects);

describe('grim-d100 part 6 data', () => {
    it('all feats and spells pass the wfrp validators', () => {
        const data = {
            ...Object.fromEntries(WFRP_ROW_KINDS.map((k) => [k, []])),
            raceProfiles: [],
            feats,
            spells,
        } as unknown as WfrpData;

        expect(wfrpIssues(data)).toEqual([]);
    });

    it('Deep Scholar (Law) is a +1 SL Lore (Law) test mod', () => {
        expect(effectsOf(feat('deep-scholar-law'))).toEqual([
            { kind: 'wfrpTestMod', test: 'lore:law', sl: 1 },
        ]);
    });

    it('Mighty Arm adds 5 Strength, Hale Constitution too (derived values stay open)', () => {
        expect(effectsOf(feat('mighty-arm'))).toEqual([
            { kind: 'modifyStat', stat: 'wfrpS', flat: 5 },
        ]);
        expect(effectsOf(feat('hale-constitution'))).toEqual([
            { kind: 'modifyStat', stat: 'wfrpT', flat: 5 },
        ]);
    });

    it('Strong Arm Boon lasts 6 rounds and is no longer manual', () => {
        const row = spell('strong-arm-boon');

        expect(row.executionMode).toBeUndefined();
        expect(row.spellEffects[0]).toMatchObject({
            kind: 'modifyStat',
            stat: 'wfrpS',
            flat: 10,
            duration: { rounds: 6 },
        });
    });

    it('Soul Draw drains max Wounds from damage dealt, Vital Siphon heals the caster', () => {
        expect(spell('soul-draw').spellEffects).toContainEqual({
            kind: 'maxHpBoost',
            amount: { percentOf: 'eventDamage', value: 50 },
            reduce: true,
            fromDamageDealt: true,
        });
        expect(spell('vital-siphon').spellEffects).toContainEqual({
            kind: 'heal',
            amount: { percentOf: 'eventDamage', value: 50 },
            target: 'self',
        });
    });
});
