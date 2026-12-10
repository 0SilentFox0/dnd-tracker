import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import {
    SpellEffectSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/schema';

interface Row {
    slug: string;
    description: string;
    targeting?: Record<string, unknown>;
    spellEffects?: Record<string, unknown>[];
}

const FILE = 'data/templates/grim-d100/spells.json';

const spells: Row[] = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), FILE), 'utf8')
);

const row = (slug: string) => {
    const found = spells.find((s) => s.slug === slug);

    if (!found) throw new Error(slug);

    return found;
};

const durationOf = (slug: string) =>
    row(slug).spellEffects?.map((e) => e.duration);

const FORMULA_ROWS = [
    'elemental-exhale',
    'huntmaster-trail',
    'shouldered-pain',
    'acid-veins',
    'crawling-plague',
    'fickle-gift',
    'short-step',
    'dark-door',
    'burrow-pool',
    'leaf-light-tread',
    'hush-field',
    'surface-stride',
    'beastsense',
    'flare-flash',
    'gilded-javelin',
    'ore-wrench',
    'quicksilver-mind',
    'bark-hide',
    'feral-surge',
    'stalker-pelt',
    'owl-counsel',
    'light-fingers-boon',
    'mantle-ward',
    'sky-lift',
    'menace-mantle',
    'dread-mantle',
    'ward-shell',
    'gloom-sight',
    'burst-orb',
    'shove-wave',
    'falling-star',
    'smiting-ash',
    'reaper-mien',
    'shield-wall-glow',
    'quiet-circle',
    'shaft-turning',
    'cloak-of-nothing',
    'steadfast-ranks',
    'sanctum-glow',
    'eightfold-seal',
    'howling-skull',
    'battle-fury',
    'spirit-pyre',
    'twin-star-fall',
    'stag-leap',
    'snare-roots',
    'winter-glare',
    'pack-frenzy',
    'ribbon-guard',
    'spellward-shout',
    'omen-glance',
    'omen-reading',
    'omen-of-ruin',
    'blaze-brand',
    'blessed-spear',
    'even-handed-blade',
    'frostbite-bolt',
    'hallowed-hammer',
    'temper-bands',
    'claw-bloom',
    'pack-howl',
    'wild-ally',
    'murk-bank',
    'briar-thicket',
    'furnace-burst',
    'cradle-kin',
    'scout-sight',
    'prowler-sight',
    'larder-keeping',
    'dry-cloak',
    'conjured-edge',
    'flicker-wreath',
    'overhead-bastion',
    'plain-veil',
    'hush-field',
    'fang-and-feather-speech',
    'carrion-cloud',
    'reaper-blade',
    'slip-grip',
    'unmake-minor-fiend',
    'last-whisper',
    'dusk-shroud',
    'cinder-mantle',
    'brow-blaze',
    'rallying-embers',
    'cleansing-burn',
    'static-cage',
    'loam-meal',
    'mending-surge',
    'lattice-snare',
    'reforge-edge',
    'weight-shift',
    'thought-slip',
    'throttling-dark',
    'borrowed-face',
    'hearth-cheer',
    'dreamless-cup',
    'charged-draught',
    'owl-eyes',
    'warding-knot',
    'lost-flock-sight',
    'age-mask',
    'haunted-hearth',
    'pain-turned-sweet',
    'mirage-swirl',
    'betrayal-whisper',
    'borrowed-mask',
    'fading-memory',
    'cradle-relief',
    'monk-fortitude',
    'calm-mind',
    'snapped-laces-hex',
    'reprieve',
    'soothing-hush',
    'radiant-zeal',
    'hate-the-wicked',
    'beastsense',
    'fang-gift',
    'frost-pelt',
    'witness-aura',
    'soil-vigour',
    'scale-mirage',
    'plague-mist',
];

describe('grim-d100 part 5 formulas', () => {
    it('all authored targeting and effects validate', () => {
        for (const s of spells) {
            if (s.targeting)
                expect(
                    SpellTargetingSchema.safeParse(s.targeting).success,
                    s.slug
                ).toBe(true);

            for (const e of s.spellEffects ?? [])
                expect(SpellEffectSchema.safeParse(e).success, s.slug).toBe(
                    true
                );
        }
    });

    it('Mantle Ward lasts WPB rounds', () => {
        expect(durationOf('mantle-ward')).toEqual([
            { rounds: { formula: 'wpb' } },
        ]);
    });

    it('Fellowship-bonus durations use fb, Initiative-bonus uses ib', () => {
        expect(durationOf('reaper-mien')).toEqual([
            { rounds: { formula: 'fb' } },
        ]);
        expect(durationOf('stag-leap')).toEqual([
            { rounds: { formula: 'fb' } },
            { rounds: { formula: 'fb' } },
        ]);
        expect(durationOf('gloom-sight')).toEqual([
            { rounds: { formula: 'ib' } },
        ]);
    });

    it('yard ranges convert to feet in the formula', () => {
        expect(row('falling-star').targeting?.range).toEqual({
            formula: 'i*3',
        });
        expect(row('twin-star-fall').targeting?.range).toEqual({
            formula: 'fel*3',
        });
        expect(row('burst-orb').targeting?.size).toEqual({
            formula: 'wpb*3',
        });
        expect(row('shield-wall-glow').targeting?.maxTargets).toEqual({
            formula: 'fb',
        });
    });

    it('rows outside the formula list carry no formulas', () => {
        for (const s of spells)
            if (!FORMULA_ROWS.includes(s.slug))
                expect(
                    JSON.stringify([s.targeting, s.spellEffects]),
                    s.slug
                ).not.toContain('"formula"');
    });
});
