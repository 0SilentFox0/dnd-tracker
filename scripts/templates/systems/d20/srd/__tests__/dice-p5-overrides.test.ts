import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { SRD_DATA_DIR } from '../lib/source';

import {
    SpellDefinitionSchema,
    SpellEffectSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/schema';

interface Effect {
    kind: string;
    [key: string]: unknown;
}
interface Row {
    slug: string;
    casting?: Record<string, unknown>;
    spellEffects?: Effect[];
    targeting: Record<string, unknown>;
    resolution?: { onSuccessEffects?: Effect[] };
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

const TOUCHED = [
    'bless',
    'bane',
    'hex',
    'hunters-mark',
    'divine-favor',
    'enlargereduce',
    'bestow-curse',
    'guidance',
    'ray-of-enfeeblement',
    'resistance',
    'beacon-of-hope',
    'harm',
    'wight_life-drain',
    'vampire_bite-bat-or-vampire-form-only',
    'vampire-spawn_bite',
    'succubus_draining-kiss',
    'sorcerous-burst',
    'pass-without-trace',
    'storm-of-vengeance',
    'tsunami',
    'sphinx-of-lore_mind-rending-roar',
    'tarrasque_thunderous-bellow',
    'adult-copper-dragon_giggling-magic',
    'ancient-copper-dragon_giggling-magic',
    'young-bronze-dragon_repulsion-breath',
    'adult-bronze-dragon_repulsion-breath',
];

describe('part 5 dice data', () => {
    it('every touched row validates', () => {
        for (const slug of TOUCHED) {
            const r = row(slug);

            expect(
                SpellTargetingSchema.safeParse(r.targeting).success,
                slug
            ).toBe(true);

            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
        }
    });

    it('bless and bane roll 1d4 on attacks and saves', () => {
        for (const [slug, roll] of [
            ['bless', '+1d4'],
            ['bane', '-1d4'],
        ]) {
            const rolls = effectsOf(slug).map((e) => [e.stat, e.roll]);

            expect(rolls, slug).toEqual([
                ['attackBonus', roll],
                ['savingThrow', roll],
            ]);
        }
    });

    it('hex and hunter mark add 1d6 against the mark', () => {
        for (const [slug, markId] of [
            ['hex', 'hex'],
            ['hunters-mark', 'hunters-mark'],
        ]) {
            const bonus = effectsOf(slug).find((e) => e.kind === 'damageBonus');

            expect(bonus, slug).toMatchObject({
                roll: '+1d6',
                perMark: markId,
            });
            expect(bonus?.flat).toBeUndefined();
        }
    });

    it('bestow curse, divine favor and enlarge roll their damage dice', () => {
        expect(
            effectsOf('bestow-curse').find((e) => e.kind === 'damageBonus')
        ).toMatchObject({ roll: '+1d8', perMark: 'bestow-curse' });
        expect(effectsOf('divine-favor')[0]).toMatchObject({ roll: '+1d4' });
        expect(JSON.stringify(effectsOf('enlargereduce'))).toContain('+1d4');
    });

    it('guidance adds 1d4 to ability checks', () => {
        expect(effectsOf('guidance')[0]).toMatchObject({
            kind: 'modifyStat',
            stat: 'checkBonus',
            roll: '+1d4',
        });
    });

    it('ray of enfeeblement cuts every damage roll by 1d8 until saved against', () => {
        expect(effectsOf('ray-of-enfeeblement')[0]).toMatchObject({
            kind: 'grantAbility',
            saveEnds: { ability: 'constitution' },
            modifiers: expect.arrayContaining([
                { kind: 'damageBonus', filter: { kind: 'all' }, roll: '-1d8' },
            ]),
        });
    });

    it('ray of enfeeblement hinders Strength attacks, and the next attack even on a success', () => {
        expect(effectsOf('ray-of-enfeeblement')[0]).toMatchObject({
            modifiers: expect.arrayContaining([
                {
                    kind: 'flag',
                    flag: 'disadvantage',
                    attackAbility: 'strength',
                },
            ]),
        });
        expect(
            row('ray-of-enfeeblement').resolution?.onSuccessEffects
        ).toMatchObject([{ flag: 'disadvantage', consumeOn: 'ownAttack' }]);
    });

    it('resistance reduces damage by 1d4 once per turn', () => {
        const [choice] = effectsOf('resistance');

        const options = Array.isArray(choice.options) ? choice.options : [];

        expect(options).toHaveLength(11);
        expect(options[0]).toMatchObject({
            kind: 'flag',
            flag: 'damageReduction',
            amount: '1d4',
            perTurn: 1,
        });
    });

    it('beacon of hope maximizes healing and gives death save advantage', () => {
        const flags = effectsOf('beacon-of-hope').map((e) => e.flag);

        expect(flags).toContain('healMaximize');
        expect(flags).toContain('deathSaveAdvantage');
    });

    it.each([
        'harm',
        'wight_life-drain',
        'vampire_bite-bat-or-vampire-form-only',
        'vampire-spawn_bite',
        'succubus_draining-kiss',
    ])('%s reduces max HP by the damage dealt', (slug) => {
        expect(
            effectsOf(slug).find((e) => e.kind === 'maxHpBoost')
        ).toMatchObject({
            reduce: true,
            fromDamageDealt: true,
            amount: { percentOf: 'eventDamage', value: 100 },
        });
    });

    it('sorcerous burst explodes up to the charisma modifier', () => {
        const casting = row('sorcerous-burst').casting;

        expect(casting?.exploding).toEqual({ max: { formula: 'cha_mod' } });
        expect(
            SpellDefinitionSchema.safeParse({
                dice: 1,
                dieSides: 8,
                cost: 'action',
                casting,
                targeting: row('sorcerous-burst').targeting,
                resolution: { kind: 'attack' },
                effects: effectsOf('sorcerous-burst'),
                raceModifiers: [],
            }).success
        ).toBe(true);
    });

    it('pass without trace adds +10 to stealth checks', () => {
        expect(effectsOf('pass-without-trace')[0]).toMatchObject({
            kind: 'modifyStat',
            stat: 'checkBonus',
            skill: 'stealth',
            flat: 10,
        });
    });

    it('giggling magic subtracts a die from attacks and checks', () => {
        for (const [slug, die] of [
            ['adult-copper-dragon_giggling-magic', '-1d6'],
            ['ancient-copper-dragon_giggling-magic', '-1d8'],
        ]) {
            const stats = effectsOf(slug)
                .filter((e) => e.kind === 'modifyStat')
                .map((e) => [e.stat, e.roll]);

            expect(stats, slug).toEqual([
                ['attackBonus', die],
                ['checkBonus', die],
            ]);
        }
    });

    it('large templates keep their text size', () => {
        expect(row('storm-of-vengeance').targeting.size).toBe(300);
        expect(row('tsunami').targeting.size).toBe(300);
        expect(row('sphinx-of-lore_mind-rending-roar').targeting.size).toBe(
            300
        );
        expect(row('tarrasque_thunderous-bellow').targeting.size).toBe(150);
    });

    it('repulsion breath pushes by dragon age', () => {
        const feet = (slug: string) =>
            effectsOf(slug).find((e) => e.kind === 'push')?.feet;

        expect(feet('young-bronze-dragon_repulsion-breath')).toBe(40);
        expect(feet('adult-bronze-dragon_repulsion-breath')).toBe(60);
    });

    it('untouched rows keep their data', () => {
        expect(effectsOf('fireball')[0]).toMatchObject({ kind: 'dealDamage' });
        expect(row('grease').targeting.kind).toBe('template');
    });
});
