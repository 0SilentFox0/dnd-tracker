import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import {
    addReadyScale,
    isScaleModified,
    offeredReadyScales,
    restoreScale,
} from '@/lib/utils/rules/scales/ready/section';
import { parseRules } from '@/lib/utils/rules/schema';

const homm = (modules?: string[], over: object = {}) =>
    parseRules({
        system: { key: 'homm', ...(modules && { modules }) },
        ...over,
    });

const mechanicsOf = (rules: ReturnType<typeof homm>) =>
    rules.customMechanics.list
        .filter((m) => m.ready === 'courage' || m.ready === 'panic')
        .map((m) => [m.ready, m.enabled]);

describe('seeding the courage scale', () => {
    it('gives a campaign with the module the scale and both mechanics', () => {
        const rules = homm(['morale']);

        expect(rules.scales.list).toMatchObject([
            { id: 'courage', ready: 'courage', enabled: true, min: -3, max: 3 },
        ]);
        expect(rules.scales.seeded).toEqual(['courage']);
        expect(mechanicsOf(rules)).toEqual([
            ['courage', true],
            ['panic', true],
        ]);
    });

    it('keeps the bound of the module', () => {
        expect(
            homm(['morale'], { morale: { enabled: true, cap: 2 } }).scales
                .list[0]
        ).toMatchObject({ min: -2, max: 2 });
    });

    it('stays off where the module was switched off', () => {
        const rules = homm(['morale'], { morale: { enabled: false, cap: 3 } });

        expect(rules.scales.list[0]?.enabled).toBe(false);
        expect(mechanicsOf(rules)).toEqual([
            ['courage', false],
            ['panic', false],
        ]);
    });

    it('only remembers a module the DM took out', () => {
        const rules = homm([]);

        expect(rules.scales.list).toEqual([]);
        expect(rules.scales.seeded).toEqual(['courage']);
        expect(mechanicsOf(rules)).toEqual([]);
    });

    it.each(['dnd5e', 'wfrp'])('gives nothing to %s', (key) => {
        const rules = parseRules({ system: { key } });

        expect(rules.scales.list).toEqual([]);
        expect(rules.scales.seeded ?? []).toEqual([]);
    });

    it('does nothing on the next read', () => {
        const once = homm(['morale']);

        expect(parseRules(JSON.parse(JSON.stringify(once)))).toEqual(once);
    });

    it('does not bring a removed scale back', () => {
        const once = homm(['morale']);

        const again = parseRules({
            ...once,
            scales: { ...once.scales, list: [] },
        });

        expect(again.scales.list).toEqual([]);
    });

    it('leaves the id of a scale of the DM alone', () => {
        const [courage] = homm(['morale']).scales.list;

        const { ready: _ready, ...own } = { ...courage!, name: 'Mine' };

        const rules = homm(['morale'], { scales: { list: [own] } });

        expect(rules.scales.list.map((s) => s.id)).toEqual([
            'courage',
            'courage_2',
        ]);
        expect(JSON.stringify(rules.customMechanics.list)).toContain(
            'scale_courage_2'
        );
    });

    it('is given to a new campaign of the preset', () => {
        const rules = parseRules(initialRules({ key: 'homm' }));

        expect(rules.scales.list).toMatchObject([{ ready: 'courage' }]);
        expect(mechanicsOf(rules)).toHaveLength(2);
    });
});

describe('the ready group of the Scales tab', () => {
    const dnd5e = parseRules({ system: { key: 'dnd5e' } });

    it('offers the scale and adds it with its mechanics', () => {
        expect(offeredReadyScales(dnd5e)).toMatchObject([{ ready: 'courage' }]);

        const next = { ...dnd5e, ...addReadyScale(dnd5e, 'courage') };

        expect(next.scales.seeded).toEqual(['courage']);
        expect(mechanicsOf(next)).toEqual([
            ['courage', true],
            ['panic', true],
        ]);
        expect(offeredReadyScales(next)).toEqual([]);
        expect(parseRules(JSON.parse(JSON.stringify(next)))).toEqual(next);
    });

    it('restores the standard scale and keeps its id and switch', () => {
        const next = { ...dnd5e, ...addReadyScale(dnd5e, 'courage') };

        const scale = next.scales.list[0]!;

        expect(isScaleModified(scale)).toBe(false);

        const changed = { ...scale, max: 9, name: 'Nerve', enabled: false };

        expect(isScaleModified(changed)).toBe(true);
        // the bound is the campaign's own choice and stays
        expect(restoreScale(changed)).toEqual({
            ...scale,
            enabled: false,
            min: -9,
            max: 9,
        });
    });
});
