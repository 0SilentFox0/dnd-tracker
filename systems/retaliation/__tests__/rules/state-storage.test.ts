import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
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

    it('moves a flat pre-ext field into its module ext', () => {
        const prev = {
            key: 'd20',
            data: { deathSaves: { successes: 0, failures: 1, stable: false } },
        };

        expect(retaliationStateData(of(prev), 1).system).toEqual({
            key: 'd20',
            data: {
                ext: {
                    deathsaves: { successes: 0, failures: 1, stable: false },
                    retaliation: { used: 1 },
                },
            },
        });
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
