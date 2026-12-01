import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { SRD_DATA_DIR } from '../lib/source';

import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

interface Effect {
    kind: string;
    [key: string]: unknown;
}
interface SpellRow {
    slug: string;
    spellEffects?: Effect[];
    targeting?: {
        onEnter?: { effects: Effect[] };
        onTurnStart?: { effects: Effect[] };
        zone?: { onEnter?: { effects: Effect[] } };
    };
}

const spells: SpellRow[] = JSON.parse(
    fs.readFileSync(path.join(SRD_DATA_DIR, 'spells.json'), 'utf8')
);

const effectsOf = (slug: string): Effect[] =>
    spells.find((s) => s.slug === slug || s.slug === `srd-2024_${slug}`)
        ?.spellEffects ?? [];

const json = (v: unknown) => JSON.stringify(v);

const zoneEffects = (slug: string): Effect[] => {
    const t = spells.find((s) => s.slug === `srd-2024_${slug}`)?.targeting as
        | { zone?: Record<string, { effects: Effect[] }>; [k: string]: unknown }
        | undefined;
    const holder = (t?.zone ?? t) as Record<string, { effects?: Effect[] }>;

    return [holder?.onEnter, holder?.onTurnStart].flatMap(
        (trigger) => trigger?.effects ?? []
    );
};

describe('part 7b condition data', () => {
    it('every touched row validates', () => {
        for (const slug of [
            'command',
            'confusion',
            'haste',
            'slow',
            'expeditious-retreat',
            'sleet-storm',
            'earthquake',
            'spare-the-dying',
            'power-word-stun',
            'divine-word',
            'adult-black-dragon_cloud-of-insects',
            'ancient-black-dragon_cloud-of-insects',
        ])
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
    });

    it('Command is a choice of five forced actions', () => {
        const [choice] = effectsOf('command');
        const options = choice.options as Effect[];

        expect(choice.kind).toBe('chooseOne');
        expect(options).toHaveLength(5);
        for (const o of options) {
            expect(o.kind).toBe('grantAbility');
            expect(json(o)).toContain('"kind":"forcedAction"');
        }
    });

    it('Confusion rolls weighted behavior and has no berserk', () => {
        const effects = effectsOf('confusion');
        const grant = effects[0] as Effect & {
            saveEnds: { ability: string };
            markers: string[];
        };

        expect(json(effects)).not.toContain('berserk');
        expect(json(effects)).toContain('"weights":[1,5,2,2]');
        expect(grant.saveEnds.ability).toBe('wisdom');
        expect(grant.markers).toEqual(['no_bonus_action', 'no_reaction']);
    });

    it('Haste grants a restricted action instead of actionsPerTurn', () => {
        const s = json(effectsOf('haste'));

        expect(s).toContain('"kind":"grantAction"');
        expect(s).toContain('"attack1"');
        expect(s).not.toContain('actionsPerTurn');
        expect(s).toContain('"lethargy"');
    });

    it('Slow restricts actions', () => {
        const s = json(effectsOf('slow'));

        expect(s).toContain('"action_or_bonus"');
        expect(s).toContain('"one_attack"');
    });

    it('Expeditious Retreat is a Dash cunning action', () => {
        expect(json(effectsOf('expeditious-retreat'))).toContain(
            '"flag":"cunningAction","actions":["dash"]'
        );
    });

    it('Sleet Storm breaks concentration, Grease does not', () => {
        expect(json(zoneEffects('sleet-storm'))).toContain(
            'breakConcentration'
        );
        expect(json(zoneEffects('grease'))).not.toContain('breakConcentration');
    });

    it('Earthquake concentration save is Constitution', () => {
        const e = effectsOf('earthquake').find(
            (x) => x.kind === 'breakConcentration'
        ) as { save: { ability: string } };

        expect(e.save.ability).toBe('constitution');
    });

    it('Cloud of Insects imposes concentration disadvantage', () => {
        for (const slug of [
            'adult-black-dragon_cloud-of-insects',
            'ancient-black-dragon_cloud-of-insects',
        ])
            expect(json(effectsOf(slug))).toContain(
                '"vsTags":["concentration"]'
            );
    });

    it('Spare the Dying stabilizes', () => {
        expect(effectsOf('spare-the-dying').map((e) => e.kind)).toEqual([
            'stabilize',
        ]);
    });

    it('Power Word Stun gates on 150 HP', () => {
        const [w] = effectsOf('power-word-stun');

        expect(w.kind).toBe('when');
        expect(json(w.if)).toContain('"amount":150');
    });

    it('Incubus Nightmare gates on 20 HP', () => {
        const [w] = effectsOf('incubus_nightmare-recharge-6');

        expect(w.kind).toBe('when');
        expect(json(w.if)).toContain('"amount":20');
    });

    it('Divine Word has four threshold branches', () => {
        const effects = effectsOf('divine-word');

        expect(effects).toHaveLength(4);
        expect(effects.every((e) => e.kind === 'when')).toBe(true);
        expect(json(effects)).toContain('killIfHpAtMost');
    });
});
