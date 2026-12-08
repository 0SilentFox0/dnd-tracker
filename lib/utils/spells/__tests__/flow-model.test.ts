import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { spellFlowModel } from '../flow-model';

import type { Spell } from '@/types/spells';

const templates = JSON.parse(
    readFileSync(
        join(process.cwd(), 'data/templates/srd-5.2/spells.json'),
        'utf8'
    )
) as (Spell & { slug: string })[];

const real = (name: string): Spell => {
    const row = templates.find((s) => s.name === name);

    if (!row) throw new Error(`missing template spell ${name}`);

    return { ...row, id: row.slug } as Spell;
};

const synthetic = (over: Partial<Spell>): Spell =>
    ({
        id: 'x',
        name: 'X',
        level: 1,
        dice: 0,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        spellEffects: [{ kind: 'note', text: 'x' }],
        raceModifiers: [],
        ...over,
    }) as Spell;

describe('spellFlowModel on real spells', () => {
    it('Fireball', () => {
        const m = spellFlowModel(real('Fireball'));

        expect(m.mode).toBe('rules');
        expect(m.trigger.when[0]).toEqual({
            key: 'summary.spell.cast',
            params: { cost: 'action' },
        });
        expect(m.trigger.if[0].key).toBe('summary.spell.ifSave');
        expect(m.trigger.if[0].params?.ability).toEqual({
            key: 'options.abilities.dexterity',
        });
        expect(m.split).toEqual({ kind: 'save', onSuccess: 'half' });
        expect(m.effects[0].damage).toBe(true);
        expect(m.upcast?.levels).toEqual([3, 4, 5, 6]);
        expect(m.upcast?.dice).toEqual(['8d6', '9d6', '10d6', '11d6']);
        expect(m.empty).toEqual(['conditions', 'zone', 'summon', 'movement']);
    });

    it('Fire Bolt', () => {
        const m = spellFlowModel(real('Fire Bolt'));

        expect(m.split).toEqual({ kind: 'attack', halfOnMiss: false });
        expect(m.upcast).toBeNull();
    });

    it('Magic Missile', () => {
        const m = spellFlowModel(real('Magic Missile'));

        expect(m.split).toBeNull();
        expect(m.effects[0].damage).toBe(true);
    });

    it('Shield', () => {
        const spell = real('Shield');

        const m = spellFlowModel(spell);

        expect(m.reaction).toBe(true);
        expect(m.trigger.when[0]).toEqual({
            key: 'summary.text',
            params: { value: spell.casting?.trigger },
        });
        expect(m.effects.every((e) => !e.damage)).toBe(true);
    });

    it('Counterspell', () => {
        const m = spellFlowModel(real('Counterspell'));

        expect(m.reaction).toBe(true);
        expect(m.trigger.when[0].key).toBe('summary.text');
        expect(m.trigger.if[0].params?.ability).toEqual({
            key: 'options.abilities.constitution',
        });
    });

    it('Hold Person', () => {
        const m = spellFlowModel(real('Hold Person'));

        expect(m.split).toMatchObject({ onSuccess: 'none' });
        expect(m.empty).not.toContain('conditions');
    });

    it('Thunderwave', () => {
        const m = spellFlowModel(real('Thunderwave'));

        expect(m.empty).not.toContain('movement');
        expect(m.effects.filter((e) => e.damage)).toHaveLength(1);
        expect(m.effects.filter((e) => !e.damage)).toHaveLength(1);
    });

    it('Cure Wounds', () => {
        const m = spellFlowModel(real('Cure Wounds'));

        expect(m.effects[0].damage).toBe(false);
        expect(m.steps).toContainEqual(
            expect.objectContaining({ kind: 'dice', damage: false })
        );
    });

    it('Find Familiar', () => {
        expect(spellFlowModel(real('Find Familiar')).empty).not.toContain(
            'summon'
        );
    });

    it('Light', () => {
        const m = spellFlowModel(real('Light'));

        expect(m.effects.every((e) => !e.damage)).toBe(true);
        expect(m.steps.some((s) => s.kind === 'dice')).toBe(false);
    });
});

describe('spellFlowModel synthetic', () => {
    it('manual execution has no rules', () => {
        expect(
            spellFlowModel(synthetic({ executionMode: 'manual' } as never)).mode
        ).toBe('none');
    });

    it('no effects and no dice has no rules', () => {
        expect(
            spellFlowModel(synthetic({ spellEffects: [], dice: 0 })).mode
        ).toBe('none');
    });

    it('reaction trigger falls back to reactionOn, then to the label', () => {
        const on = spellFlowModel(
            synthetic({
                cost: 'reaction',
                casting: { reactionOn: { on: 'damageTaken' } },
            } as never)
        );

        expect(on.trigger.when[0].key).toBe(
            'triggers.reaction.options.on.damageTaken'
        );

        const bare = spellFlowModel(synthetic({ cost: 'reaction' }));

        expect(bare.trigger.when[0].key).toBe('triggers.reaction.label');
    });

    it('system test resolution', () => {
        const m = spellFlowModel(
            synthetic({
                resolution: { kind: 'systemTest', test: 'x', onPass: 'none' },
            } as never)
        );

        expect(m.trigger.if[0].key).toBe('summary.spell.ifTest');
        expect(m.split).toBeNull();
        expect(m.steps).toContainEqual(
            expect.objectContaining({ kind: 'resolution' })
        );
    });
});
