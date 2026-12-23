import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { deathSavesOf } from '@/systems/deathsaves/rules/state';
import { OFFHAND } from '@/systems/offhand/rules/ext-codec';
import {
    retaliationStateData,
    retaliationsUsedOf,
} from '@/systems/retaliation/rules/state';
import type { BattleParticipant } from '@/types/battle';

const of = (system?: BattleParticipant['battleData']['system']) => {
    const p = makeParticipant({ id: 'p' });

    return { ...p, battleData: { ...p.battleData, system } };
};

describe('retaliation ext storage shape', () => {
    it('a fresh slot holds only ext.retaliation', () => {
        expect(retaliationStateData(of(), 2).system).toEqual({
            key: 'd20',
            data: { ext: { retaliation: { used: 2 } } },
        });
    });

    it('a zero count is stored, not dropped', () => {
        expect(retaliationStateData(of(), 0).system).toEqual({
            key: 'd20',
            data: { ext: { retaliation: { used: 0 } } },
        });
    });

    it('keeps the other modules ext and replaces the old count', () => {
        const prev = {
            key: 'd20',
            data: {
                ext: {
                    inspiration: { spent: true },
                    retaliation: { used: 1 },
                },
            },
        };

        expect(retaliationStateData(of(prev), 3).system).toEqual({
            key: 'd20',
            data: {
                ext: { inspiration: { spent: true }, retaliation: { used: 3 } },
            },
        });
    });

    it('leaves the flat pre-ext field of another module in place and readable', () => {
        const deathSaves = { successes: 0, failures: 1, stable: false };

        const { system } = retaliationStateData(
            of({ key: 'd20', data: { deathSaves } }),
            1
        );

        expect(system).toEqual({
            key: 'd20',
            data: { deathSaves, ext: { retaliation: { used: 1 } } },
        });
        expect(deathSavesOf(of(system))).toEqual(deathSaves);
    });

    it('a d20 write of another module keeps ext.retaliation as stored', () => {
        const prev = {
            key: 'd20',
            data: { ext: { retaliation: { used: 2 } } },
        };

        const next = OFFHAND.with(of(prev), { attackedWithLight: true });

        expect(next.battleData.system).toEqual({
            key: 'd20',
            data: {
                ext: {
                    offhand: { attackedWithLight: true },
                    retaliation: { used: 2 },
                },
            },
        });
        expect(retaliationsUsedOf(next)).toBe(2);
    });
});
