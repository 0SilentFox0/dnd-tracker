import { afterEach, describe, expect, it } from 'vitest';

import { defineAddon } from '../compose';

import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { MODULES } from '@/lib/utils/rules/systems/registry';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

const sel = (modules?: string[]) => ({ system: { key: 'dnd5e', modules } });

describe('ruleSystemOf composition', () => {
    afterEach(() => {
        delete MODULES['t-a'];
        delete MODULES['t-b'];
    });

    it('a base without modules resolves to its own definition', () => {
        expect(ruleSystemOf({ system: { key: 'd20' } })).toBe(MODULES.d20);
        expect(ruleSystemOf(sel()).key).toBe('dnd5e');
    });

    it('different module sets do not share a cache entry', () => {
        MODULES['t-a'] = defineAddon<RuleSystemDefinition>(() => ({
            ext: { downtime: true },
        }));
        MODULES['t-b'] = defineAddon<RuleSystemDefinition>(() => ({
            ext: { corruption: true },
        }));

        const a = ruleSystemOf(sel(['t-a']));

        const b = ruleSystemOf(sel(['t-b']));

        const plain = ruleSystemOf(sel());

        expect([a.ext?.downtime, a.ext?.corruption]).toEqual([true, undefined]);
        expect([b.ext?.downtime, b.ext?.corruption]).toEqual([undefined, true]);
        expect([plain.ext?.downtime, plain.ext?.corruption]).toEqual([
            undefined,
            undefined,
        ]);
        expect(ruleSystemOf(sel(['t-a']))).toBe(a);
    });

    it('an unknown module id throws', () => {
        expect(() => ruleSystemOf(sel(['nope']))).toThrow(/nope/);
    });
});
