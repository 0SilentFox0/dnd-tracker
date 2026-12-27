import { describe, expect, it } from 'vitest';

import { MAGIC_LAYERS_DEFAULTS } from '../defaults';
import { MagicLayersShape } from '../schema';

import { castSpellInputSchema } from '@/lib/schemas/battle/battles';
import { isMagicPool, MANA_KEY, spellUseKey } from '@/lib/utils/battle/spell/pay/keys';
import { parseRules } from '@/lib/utils/rules/schema';

const roll = {
    bonus: 'spellAttack',
    atLeast: 13,
    perLevel: 1,
    fromLevel: 1,
    rolls: 'player',
};

const system = { key: 'dnd5e' };

const stored = (magicLayers: unknown) =>
    parseRules({ system, magicLayers }).magicLayers;

describe('magicLayers section', () => {
    it('reads an empty section as the default', () => {
        expect(parseRules({ system }).magicLayers).toEqual(MAGIC_LAYERS_DEFAULTS);
        expect(stored({})).toEqual(MAGIC_LAYERS_DEFAULTS);
    });

    it('accepts its own default', () => {
        expect(MagicLayersShape.parse(MAGIC_LAYERS_DEFAULTS)).toEqual(
            MAGIC_LAYERS_DEFAULTS
        );
    });

    it('reads a roll without a failure cost as the full price', () => {
        expect(stored({ roll }).roll?.onFail).toEqual({
            cost: 'full',
            effects: [],
        });
        expect(
            stored({ roll: { ...roll, onFail: {} } }).roll?.onFail.cost
        ).toBe('full');
    });

    it('rescues every item on its own', () => {
        const rules = stored({
            payment: 'mana',
            shortfall: 'sometimes',
            prices: [1, 2],
        });

        expect(rules).toEqual({ ...MAGIC_LAYERS_DEFAULTS, payment: 'mana' });
    });

    it.each([
        ['prices', Array(8).fill(1)],
        ['prices', Array(10).fill(1)],
        ['prices', [...Array(8).fill(1), 100]],
        ['healthPrices', [...Array(8).fill(1), 0]],
    ])('refuses %s %j', (item, value) => {
        expect(
            MagicLayersShape.safeParse({
                ...MAGIC_LAYERS_DEFAULTS,
                [item]: value,
            }).success
        ).toBe(false);
    });
});

describe('magic pool keys and slot keys', () => {
    it('marks the magic pools', () => {
        expect([MANA_KEY, spellUseKey('s1')].every(isMagicPool)).toBe(true);
        expect(isMagicPool('pool:wand')).toBe(false);
    });

    it.each(['1', '9', 'pact', 'pay:3', 'hp:9'])('accepts %s', (key) => {
        expect(castSpellInputSchema.shape.slotKey.safeParse(key).success).toBe(true);
    });
});
