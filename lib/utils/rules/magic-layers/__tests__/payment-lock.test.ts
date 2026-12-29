import { describe, expect, it } from 'vitest';

import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import { paymentChanged } from '@/lib/utils/rules/magic-layers/payment-lock';
import { MAGIC_PAYMENTS } from '@/lib/utils/rules/magic-layers/schema';
import { planRestore } from '@/lib/utils/rules-history/restore-plan';

const system = { key: 'dnd5e' };

const scale = (id: string, change = 'spend') => ({ id, change });

const layers = (patch: Record<string, unknown>) => ({
    system,
    magicLayers: { ...MAGIC_LAYERS_DEFAULTS, ...patch },
});

const paying = (payment: string) =>
    layers({ payment, scale: payment === 'scale' ? scale('heat') : null });

describe('paymentChanged', () => {
    it('is true for every pair of different payments', () => {
        for (const from of MAGIC_PAYMENTS)
            for (const to of MAGIC_PAYMENTS)
                expect(
                    paymentChanged(paying(from), paying(to)),
                    `${from} -> ${to}`
                ).toBe(from !== to);
    });

    it('reads an absent or broken section as the payment of the system', () => {
        const absent = [{ system }, {}, null, { magicLayers: 'x' }];

        for (const raw of [...absent, layers({ payment: 'gold' })]) {
            expect(paymentChanged(paying('system'), raw)).toBe(false);
            expect(paymentChanged(raw, paying('mana'))).toBe(true);
        }
    });

    it('tells scales apart by id only', () => {
        const heat = layers({ payment: 'scale', scale: scale('heat') });

        expect(
            paymentChanged(
                heat,
                layers({ payment: 'scale', scale: scale('ash') })
            )
        ).toBe(true);
        expect(
            paymentChanged(
                heat,
                layers({ payment: 'scale', scale: scale('heat', 'gain') })
            )
        ).toBe(false);
    });

    it('ignores the scale while another payment is on', () => {
        expect(
            paymentChanged(
                layers({ payment: 'mana', scale: null }),
                layers({ payment: 'mana', scale: scale('heat') })
            )
        ).toBe(false);
    });

    it('ignores prices, the reserve, recovery, the roll and the shortfall', () => {
        const changed = layers({
            payment: 'mana',
            prices: [1, 1, 1, 1, 1, 1, 1, 1, 1],
            mana: { ...MAGIC_LAYERS_DEFAULTS.mana, max: 'slots', view: 'pips' },
            recovery: { short: 'all', perRound: 3, start: 'empty' },
            roll: { bonus: 2, atLeast: 10, perLevel: 1, fromLevel: 1 },
            shortfall: 'health',
        });

        expect(paymentChanged(paying('mana'), changed)).toBe(false);
    });
});

describe('planRestore and the payment lock', () => {
    const plan = (
        facts: Partial<{ hasCharacters: boolean; inBattle: boolean }>,
        current: unknown = paying('mana'),
        target: unknown = paying('system')
    ) =>
        planRestore({
            current,
            target,
            usedConditions: new Set(),
            facts: {
                systemLocked: false,
                hasCharacters: false,
                inBattle: false,
                ...facts,
            },
        });

    it('blocks another payment of heroes during a battle, with the changes shown', () => {
        const result = plan({ hasCharacters: true, inBattle: true });

        expect(result.blocked).toBe('paymentInBattle');
        expect(result.changes.length).toBeGreaterThan(0);
    });

    it('lets it pass without heroes or with the same payment', () => {
        expect(plan({}).blocked).toBeNull();
        expect(
            plan({ hasCharacters: true }, paying('mana'), paying('mana'))
                .blocked
        ).toBeNull();
    });

    it('names an earlier reason first', () => {
        expect(
            planRestore({
                current: paying('mana'),
                target: { ...paying('system'), system: { key: 'homm' } },
                usedConditions: new Set(),
                facts: {
                    systemLocked: true,
                    hasCharacters: true,
                    inBattle: false,
                },
            }).blocked
        ).toBe('systemLocked');
    });
});
