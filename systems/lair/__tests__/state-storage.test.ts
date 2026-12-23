import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { INSPIRATION } from '@/systems/inspiration/rules/ext-codec';
import { lairStateData, lairStateOf } from '@/systems/lair/rules/state';
import { OFFHAND } from '@/systems/offhand/rules/ext-codec';
import type { BattleParticipant } from '@/types/battle';

const LAIR = { active: true, usedRound: 2, lastKey: 'k', baseResistances: 2 };

const of = (system?: BattleParticipant['battleData']['system']) => {
    const p = makeParticipant({ id: 'p' });

    return { ...p, battleData: { ...p.battleData, system } };
};

describe('lair ext storage shape', () => {
    it('a fresh slot holds only ext.lair', () => {
        expect(lairStateData(of(), LAIR).system).toEqual({
            key: 'd20',
            data: { ext: { lair: LAIR } },
        });
    });

    it('optional fields stay out of the stored object when unset', () => {
        const lair = { active: false, baseResistances: 0 };

        expect(lairStateData(of(), lair).system).toEqual({
            key: 'd20',
            data: { ext: { lair } },
        });
    });

    it('keeps the other modules ext and replaces the old lair', () => {
        const prev = {
            key: 'd20',
            data: {
                ext: {
                    deathsaves: { successes: 1, failures: 0, stable: false },
                    lair: { active: false, baseResistances: 1 },
                },
            },
        };

        expect(lairStateData(of(prev), LAIR).system).toEqual({
            key: 'd20',
            data: { ext: { deathsaves: prev.data.ext.deathsaves, lair: LAIR } },
        });
    });

    it('leaves the flat pre-ext field of another module in place and readable', () => {
        const prev = {
            key: 'd20',
            data: { attackedWithLight: true, ext: { lair: LAIR } },
        };

        const { system } = lairStateData(of(prev), LAIR);

        expect(system).toEqual(prev);
        expect(OFFHAND.of(of(system))).toEqual({ attackedWithLight: true });
    });

    it('a d20 write of another module keeps ext.lair as stored', () => {
        const prev = { key: 'd20', data: { ext: { lair: LAIR } } };

        const next = INSPIRATION.with(of(prev), { available: true });

        expect(next.battleData.system).toEqual({
            key: 'd20',
            data: { ext: { lair: LAIR, inspiration: { available: true } } },
        });
        expect(lairStateOf(next)).toEqual(LAIR);
    });

    it('reads what it wrote', () => {
        const p = {
            ...of(),
            battleData: { ...of().battleData, ...lairStateData(of(), LAIR) },
        };

        expect(lairStateOf(p)).toEqual(LAIR);
    });
});
