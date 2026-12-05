import { describe, expect, it } from 'vitest';

import { grantedApAt } from '../granted-armour';

import { makeParticipant, resolved } from '@/lib/utils/abilities/__tests__/fixtures';

const armoured = (effect: object) => {
    const p = makeParticipant({ id: 't' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: [
                resolved({
                    id: 'a',
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'wfrpArmour', ...effect }],
                } as never),
            ],
        },
    };
};

describe('grantedApAt', () => {
    it('reads a granted location and zero elsewhere', () => {
        const p = armoured({ head: 4, body: 2 });

        expect(grantedApAt(p, 'head')).toBe(4);
        expect(grantedApAt(p, 'body')).toBe(2);
        expect(grantedApAt(p, 'leg')).toBe(0);
    });

    it('clamps to the AP cap', () => {
        expect(grantedApAt(armoured({ head: 12 }), 'head')).toBe(12);
    });

    it('is zero without an armour effect', () => {
        expect(grantedApAt(makeParticipant({ id: 'x' }), 'head')).toBe(0);
    });
});
