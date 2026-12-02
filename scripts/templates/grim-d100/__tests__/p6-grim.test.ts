import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';

import { describe, expect, it } from 'vitest';

import { WFRP_ROW_KINDS, type WfrpData } from '../../systems/wfrp/common';
import { wfrpIssues } from '../../systems/wfrp/validate';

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

const CHANGED = {
    feats: [
        'deep-scholar-folklore',
        'deep-scholar-genealogy',
        'deep-scholar-heraldry',
        'deep-scholar-history',
        'deep-scholar-law',
        'deep-scholar-medicine',
        'deep-scholar-metallurgy',
        'deep-scholar-politics',
        'deep-scholar-riverways',
        'deep-scholar-science',
        'deep-scholar-spirits',
        'deep-scholar-wrecks',
        'accent-mimic',
        'alley-prowler',
        'alms-charm',
        'coin-lore',
        'easy-talker',
        'fast-runner',
        'fervent-cause-faith',
        'fervent-cause-guild',
        'fervent-cause-homeland',
        'gaming-streak',
        'helm-craft',
        'inner-compass',
        'keen-sense-smell',
        'keen-sense-taste',
        'keen-sense-touch',
        'looming-menace',
        'palm-greaser',
        'quick-reckoner',
        'rallying-voice',
        'snare-wise',
        'spring-back',
        'trouble-sniffer',
        'true-ear',
        'tunnel-stalker',
        'unbowed-will',
        'wall-climber',
        'whip-hand',
        'wildwalker',
        'haggler-s-instinct',
        'keen-ears',
        'lamp-lit-studies',
        'light-fingers',
        'light-step',
        'lock-whisperer',
        'river-reader',
        'road-worn',
        'silver-tongue',
        'steel-nerves',
        'trail-sense',
        'underfoot',
        'deft-hands',
        'hale-constitution',
        'level-head',
        'mighty-arm',
        'quick-feet',
        'sharp-mind',
        'steady-shooter',
        'winning-ways',
    ],
    spells: [
        'clear-head-boon',
        'deft-fingers-boon',
        'iron-hide-boon',
        'keen-hand-boon',
        'light-foot-boon',
        'silver-tongue-boon',
        'stout-heart-boon',
        'strong-arm-boon',
        'sure-aim-boon',
        'quicksilver-mind',
        'bark-hide',
        'feral-surge',
        'owl-counsel',
        'stalker-pelt',
        'light-fingers-boon',
        'soul-draw',
        'vital-siphon',
    ],
};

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

    it('rows outside the p6 list are unchanged against HEAD', () => {
        for (const [file, rows, slugs] of [
            ['feats', feats, CHANGED.feats],
            ['spells', spells, CHANGED.spells],
        ] as const) {
            const head = JSON.parse(
                execFileSync(
                    'git',
                    ['show', `ecb7719bc:data/templates/grim-d100/${file}.json`],
                    { encoding: 'utf8', maxBuffer: 1 << 26 }
                )
            ) as Array<Record<string, any>>;

            expect(rows.length).toBe(head.length);

            for (const old of head)
                if (!slugs.includes(old.slug))
                    expect(rows.find((r) => r.slug === old.slug)).toEqual(old);
        }
    });
});
