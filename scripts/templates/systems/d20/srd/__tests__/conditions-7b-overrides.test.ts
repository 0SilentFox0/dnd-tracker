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
    resolution?: { kind: string; ability?: string; onSuccess?: string };
    targeting?: {
        range?: number;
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

const spellRow = (slug: string) =>
    spells.find((s) => s.slug === `srd-2024_${slug}`);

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

        const grant = effects[0] as unknown as {
            kind: string;
            saveEnds: { ability: string };
            markers: string[];
        };

        expect(json(effects)).not.toContain('berserk');
        expect(json(effects)).toContain('"weights":[1,5,2,2]');
        expect(grant.saveEnds.ability).toBe('wisdom');
        expect(grant.markers).toEqual(['no_bonus_action', 'no_reaction']);
        expect(spellRow('confusion')?.resolution).toEqual({
            kind: 'save',
            ability: 'wisdom',
            onSuccess: 'none',
        });
    });

    it('Haste grants a restricted action instead of actionsPerTurn', () => {
        const s = json(effectsOf('haste'));

        expect(s).toContain('"kind":"grantAction"');
        expect(s).toContain('"attack1"');
        expect(s).not.toContain('actionsPerTurn');
        expect(s).toContain('"lethargy"');
    });

    it('Slow is one saveEnds carrier with markers, speed, AC and a Dex-only save penalty', () => {
        const effects = effectsOf('slow');

        const grant = effects[0] as Effect & {
            saveEnds: { ability: string };
            markers: string[];
        };

        expect(effects).toHaveLength(1);
        expect(grant.kind).toBe('grantAbility');
        expect(grant.saveEnds.ability).toBe('wisdom');
        expect(grant.markers).toEqual([
            'no_reaction',
            'action_or_bonus',
            'one_attack',
        ]);
        expect(json(grant.modifiers)).toContain('"stat":"speed"');
        expect(json(grant.modifiers)).toContain('"stat":"armor"');
        expect(json(grant.modifiers)).toContain(
            '"stat":"savingThrow","saveAbility":"dexterity","flat":-2'
        );
    });

    it('Expeditious Retreat is a Dash cunning action', () => {
        expect(json(effectsOf('expeditious-retreat'))).toContain(
            '"flag":"cunningAction","actions":["dash"]'
        );
        expect(json(effectsOf('expeditious-retreat'))).toContain(
            '"kind":"grantAction","extraActions":1,"only":["dash"]'
        );
    });

    it('Sleet Storm breaks concentration, Grease does not', () => {
        expect(json(zoneEffects('sleet-storm'))).toContain(
            'breakConcentration'
        );
        expect(json(zoneEffects('grease'))).not.toContain('breakConcentration');
    });

    it('Earthquake breaks concentration with no extra save, in the zone too', () => {
        const e = effectsOf('earthquake').find(
            (x) => x.kind === 'breakConcentration'
        ) as Effect;

        expect(e.save).toBeUndefined();
        expect(json(zoneEffects('earthquake'))).toContain('breakConcentration');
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

    it('Spare the Dying reaches 15 feet', () => {
        expect(spellRow('spare-the-dying')?.targeting?.range).toBe(15);
    });

    it('Power Word Stun has no initial save', () => {
        expect(spellRow('power-word-stun')?.resolution?.kind).toBe('auto');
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

    it('Divine Word has four threshold branches and a banish branch', () => {
        const effects = effectsOf('divine-word');

        expect(effects).toHaveLength(5);
        expect(effects.every((e) => e.kind === 'when')).toBe(true);
        expect(json(effects)).toContain('killIfHpAtMost');
    });
});
