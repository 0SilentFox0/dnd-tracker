import { expect, it } from 'vitest';

import { modelDelegate } from '../model-delegate';

it('gives the delegate of a known model and refuses an unknown name', async () => {
    const db = { unit: { findMany: async () => [{ id: 'u1' }] } };

    expect(await modelDelegate(db, 'unit').findMany({})).toEqual([
        { id: 'u1' },
    ]);
    expect(() => modelDelegate(db, 'units')).toThrow('No model "units"');
});
