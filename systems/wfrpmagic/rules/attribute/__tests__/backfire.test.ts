import { describe, expect, it } from 'vitest';

import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { applyWfrpBackfire } from '@/systems/wfrpmagic/rules/attribute/backfire';

const HIGH = () => 0.999;

const run = (effect: { kind: string; [k: string]: unknown }, sl: number) =>
    applyWfrpBackfire([caster()], [effect], {
        casterId: 'c',
        sl,
        round: 1,
        rules: WFRP_RULES,
        rng: HIGH,
    });

describe('wfrpBackfire', () => {
    it('wounds the caster for the dice plus SL', () => {
        const r = run({ kind: 'wfrpBackfire', damage: '1d10', plusSl: true }, 2);

        expect(r.participants[0]!.combatStats.currentHp).toBe(20 - 12);
        expect(r.messages.length).toBeGreaterThan(0);
    });

    it('ignores SL without plusSl', () => {
        const r = run({ kind: 'wfrpBackfire', damage: '1d10' }, 4);

        expect(r.participants[0]!.combatStats.currentHp).toBe(10);
    });

    it('does nothing for other effects', () => {
        const r = run({ kind: 'wfrpSlay' }, 4);

        expect(r.participants[0]!.combatStats.currentHp).toBe(20);
        expect(r.messages).toEqual([]);
    });
});
