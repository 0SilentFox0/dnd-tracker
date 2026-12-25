import { describe, expect, it } from 'vitest';

import { foreignLimits } from '@/lib/utils/abilities/limits-in-system';

const of = (key: string, modules?: string[]) =>
    [...foreignLimits({ key, ...(modules && { modules }) })].sort();

describe('foreignLimits', () => {
    it('wfrp has no rests, no legendary actions and no lair', () => {
        expect(of('wfrp')).toEqual(['lair', 'legendaryCost', 'perRest']);
    });

    it('dnd5e and homm know every limit', () => {
        expect(of('dnd5e')).toEqual([]);
        expect(of('homm')).toEqual([]);
    });

    it('the bare base and a preset with the module off lack only the lair', () => {
        expect(of('d20')).toEqual(['lair']);
        expect(of('dnd5e', [])).toEqual(['lair']);
        expect(of('d20', ['lair'])).toEqual([]);
    });
});
