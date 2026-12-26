import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { RULE_SYSTEM_REGISTRY, ruleSystemOf, systemKeyOf } from '../lookup';
import { RULE_SYSTEM_KEYS } from '../meta';

import { SYSTEM_UI } from '@/components/systems/registry';
import { SYSTEM_SERVER } from '@/lib/server/systems/registry';
import { distanceOf } from '@/lib/utils/battle/grid/cell-feet';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { must } from '@/systems/wfrp/rules/traits/__tests__/fixtures';

const sheetInput = {
    characteristics: {} as never,
    resources: {},
    rules: DEFAULT_RULES,
};

describe('rule system registry', () => {
    it('ruleSystemOf throws a readable error for an unknown key', () => {
        expect(() => ruleSystemOf({ system: { key: 'd6pool' } })).toThrow(
            'Unknown rule system: d6pool'
        );
    });

    it('has the four keys', () => {
        expect(Object.keys(RULE_SYSTEM_REGISTRY).sort()).toEqual([
            'd20',
            'dnd5e',
            'homm',
            'wfrp',
        ]);
    });

    it('registries of logic, ui and server schemas cover the same keys', () => {
        const keys = [...RULE_SYSTEM_KEYS].sort();

        expect(Object.keys(RULE_SYSTEM_REGISTRY).sort()).toEqual(keys);
        expect(Object.keys(SYSTEM_UI).sort()).toEqual(keys);
        expect(Object.keys(SYSTEM_SERVER).sort()).toEqual(keys);
    });

    it('the contract file names no system and no function type of one', () => {
        const text = readFileSync(
            path.join(process.cwd(), 'lib/utils/rules/systems/types.ts'),
            'utf8'
        );

        expect(text).not.toContain('@/systems/');
        expect(text).not.toMatch(
            /typeof (plan|roll|armour|encumbrance|wfrp|advance|validate|QUALITY)/
        );
    });

    it('only wfrp drops alignments from the identity', () => {
        expect(RULE_SYSTEM_REGISTRY.wfrp.identity?.alignments).toBeUndefined();
        expect(RULE_SYSTEM_REGISTRY.homm.identity?.alignments).toBe(true);
        expect(RULE_SYSTEM_REGISTRY.dnd5e.identity?.alignments).toBe(true);
    });

    it('only wfrp defines equipment', () => {
        expect(RULE_SYSTEM_REGISTRY.wfrp.equipment).toBeDefined();
        expect(RULE_SYSTEM_REGISTRY.homm.equipment).toBeUndefined();
        expect(RULE_SYSTEM_REGISTRY.dnd5e.equipment).toBeUndefined();
    });

    it('only wfrp defines traits', () => {
        expect(RULE_SYSTEM_REGISTRY.wfrp.traits).toBeDefined();
        expect(RULE_SYSTEM_REGISTRY.homm.traits).toBeUndefined();
        expect(RULE_SYSTEM_REGISTRY.dnd5e.traits).toBeUndefined();
    });

    it('only wfrp defines downtime', () => {
        expect(RULE_SYSTEM_REGISTRY.wfrp.ext?.downtime).toBe(true);
        expect(RULE_SYSTEM_REGISTRY.homm.ext?.downtime).toBeUndefined();
        expect(RULE_SYSTEM_REGISTRY.dnd5e.ext?.downtime).toBeUndefined();
    });

    it('only wfrp defines corruption', () => {
        expect(RULE_SYSTEM_REGISTRY.wfrp.ext?.corruption).toBe(true);
        expect(RULE_SYSTEM_REGISTRY.homm.ext?.corruption).toBeUndefined();
        expect(RULE_SYSTEM_REGISTRY.dnd5e.ext?.corruption).toBeUndefined();
    });

    it('resolves from rules', () => {
        expect(ruleSystemOf(DEFAULT_RULES).key).toBe('homm');
        expect(systemKeyOf({ system: { key: 'wfrp' } })).toBe('wfrp');
    });

    it('d20 systems keep the existing behaviour', () => {
        for (const key of ['homm', 'dnd5e'] as const) {
            const s = RULE_SYSTEM_REGISTRY[key];

            expect(typeof s.progression.maxHp).toBe('function');
            expect(s.characteristics.sheetBlock(sheetInput)).toBeUndefined();
            expect(s.sheetTest.accepts({ kind: 'check' })).toBe(true);
            expect(s.sheetTest.accepts({ kind: 'test' })).toBe(false);
            expect(distanceOf({ system: { key } })).toEqual({
                unit: 'ft',
                perCell: 5,
            });
            expect(s.progression.levels).toBe(true);
            expect(s).toMatchObject({ lineage: true, attacks: true });
        }
    });

    it('wfrp accepts tests only and is battle-ready', () => {
        const s = RULE_SYSTEM_REGISTRY.wfrp;

        expect(s.sheetTest.accepts({ kind: 'test' })).toBe(true);
        expect(s.sheetTest.accepts({ kind: 'check' })).toBe(false);
        expect(s.combat.hitModel).toBeDefined();
        expect(distanceOf({ system: { key: 'wfrp' } })).toEqual({
            unit: 'yd',
            perCell: 2,
        });
        expect(s.progression.levels).toBeUndefined();
        expect(s).toMatchObject({ attacks: false });
            expect(s.lineage).toBeUndefined();
    });

    it('creation exists only for wfrp', () => {
        expect(RULE_SYSTEM_REGISTRY.wfrp.creation).toBeDefined();
        expect(RULE_SYSTEM_REGISTRY.homm.creation).toBeUndefined();
        expect(RULE_SYSTEM_REGISTRY.dnd5e.creation).toBeUndefined();
    });

    it('conditions and input hooks exist only for wfrp', () => {
        expect(RULE_SYSTEM_REGISTRY.wfrp.conditions).toBeDefined();
        expect(RULE_SYSTEM_REGISTRY.wfrp.combat.input).toBeDefined();

        for (const key of ['homm', 'dnd5e'] as const) {
            expect(RULE_SYSTEM_REGISTRY[key].conditions).toBeUndefined();
            expect(RULE_SYSTEM_REGISTRY[key].combat.input).toBeUndefined();
        }

        const catalog = must(RULE_SYSTEM_REGISTRY.wfrp.conditions).catalog;

        const by = (k: string) => catalog.find((c) => c.key === k);

        expect(catalog).toHaveLength(14);
        expect(by('prone')).toMatchObject({ endTest: 'stand', maxLevel: null });
        expect(by('fatigued')?.endTest).toBeNull();
        expect(by('bleeding')?.maxLevel).toBe(10);
        expect(by('bleeding')?.endTest).toBe('roll');
    });

    it('inventory tab is on for every system; items (5e magic items) only for d20 systems', () => {
        for (const key of ['homm', 'dnd5e', 'wfrp'] as const)
            expect(RULE_SYSTEM_REGISTRY[key].inventory).toBe(true);

        expect(RULE_SYSTEM_REGISTRY.wfrp.items).toBe(false);
        expect(RULE_SYSTEM_REGISTRY.dnd5e.items).toBe(true);
    });
});
