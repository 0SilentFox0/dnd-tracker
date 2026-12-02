import { describe, expect, it } from 'vitest';

import { type D20ExtCodec, registerD20Ext } from '@/systems/d20/rules/state';

const codec = (key: string): D20ExtCodec => ({
    key,
    read: () => ({}),
    write: () => undefined,
});

describe('registerD20Ext', () => {
    it('accepts the same codec object twice', () => {
        const c = codec('test-register-same');

        registerD20Ext(c);

        expect(() => registerD20Ext(c)).not.toThrow();
    });

    it('throws when a different codec takes an existing key', () => {
        registerD20Ext(codec('test-register-clash'));

        expect(() => registerD20Ext(codec('test-register-clash'))).toThrow(
            'test-register-clash'
        );
    });
});
