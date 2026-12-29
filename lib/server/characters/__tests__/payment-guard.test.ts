import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    assertSamePayment,
    storedPayment,
} from '@/lib/server/characters/payment-guard';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';

const tx = (row?: { payment?: unknown; scale?: unknown }) =>
    ({ $queryRaw: vi.fn(async () => (row ? [row] : [])) }) as never;

const paying = (payment: 'system' | 'mana') => ({
    ...DEFAULT_RULES,
    magicLayers: { ...MAGIC_LAYERS_DEFAULTS, payment },
});

describe('storedPayment', () => {
    it.each([
        [undefined, 'system'],
        [{ payment: null, scale: null }, 'system'],
        [{ payment: 'mana' }, 'mana'],
        [{ payment: 'scale', scale: null }, 'scale:'],
        [{ payment: 'nonsense' }, 'system'],
    ])('reads %j as %s', async (row, payment) => {
        expect(await storedPayment(tx(row), 'c1')).toBe(payment);
    });
});

describe('assertSamePayment', () => {
    it('passes while the campaign pays as the writer planned', async () => {
        await expect(
            assertSamePayment(tx({ payment: 'mana' }), 'c1', paying('mana'))
        ).resolves.toBeUndefined();
    });

    it('409 once the campaign pays another way', async () => {
        await expect(
            assertSamePayment(tx({ payment: 'mana' }), 'c1', paying('system'))
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.MAGIC_POOL_CHANGED,
        });
    });
});
