import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    d20State,
    withD20State,
} from '@/systems/d20/rules/state';
import { INSPIRATION } from '@/systems/inspiration/rules/ext-codec';
import { OFFHAND } from '@/systems/offhand/rules/ext-codec';
import type { BattleParticipant } from '@/types/battle';

const of = (
    battleData: Partial<BattleParticipant['battleData']>
): BattleParticipant => {
    const p = makeParticipant({ id: 'p' });

    return { ...p, battleData: { ...p.battleData, ...battleData } };
};

const stateOf = (p: BattleParticipant) => ({
    ...d20State(p),
    ...OFFHAND.of(p),
    inspiration: INSPIRATION.of(p)?.available,
    inspirationSpent: INSPIRATION.of(p)?.spent,
});

const SAVES = { successes: 1, failures: 2, stable: false };

describe('d20State read', () => {
    it('reads the slot', () => {
        const p = of({
            system: {
                key: 'd20',
                data: { deathSaves: SAVES, attackedWithLight: true },
            },
        });

        expect(stateOf(p)).toEqual({
            deathSaves: SAVES,
            attackedWithLight: true,
        });
    });

    it('an empty slot is an empty state', () => {
        expect(stateOf(of({ system: { key: 'd20', data: {} } }))).toEqual({});
    });

    it('has nothing without a slot', () => {
        expect(stateOf(of({}))).toEqual({});
    });

    it("another system's slot is ignored", () => {
        expect(stateOf(of({ system: { key: 'other', data: {} } }))).toEqual(
            {}
        );
    });

    it('drops an invalid field and keeps the rest', () => {
        const p = of({
            system: {
                key: 'd20',
                data: {
                    deathSaves: { successes: 'x', failures: 1 },
                    inspiration: 'yes',
                    inspirationSpent: true,
                },
            },
        });

        expect(stateOf(p)).toEqual({ inspirationSpent: true });
    });
});

describe('d20StateData', () => {
    it('writes its own entry and leaves the flat fields of other modules', () => {
        const prev = {
            key: 'd20',
            data: { deathSaves: SAVES, inspiration: true },
        };

        const data = OFFHAND.patch(of({ system: prev }), {
            attackedWithLight: true,
        });

        expect(data.system).toEqual({
            key: 'd20',
            data: {
                ...prev.data,
                ext: { offhand: { attackedWithLight: true } },
            },
        });
    });

    it('keeps the ext of other modules from the previous slot', () => {
        const prev = {
            key: 'd20',
            data: { inspiration: true, ext: { retaliation: { used: 1 } } },
        };

        const data = INSPIRATION.patch(of({ system: prev }), { spent: true });

        expect(data.system).toEqual({
            key: 'd20',
            data: {
                ext: {
                    retaliation: { used: 1 },
                    inspiration: { spent: true },
                },
            },
        });
    });

    it('clearing one module keeps the state of the others', () => {
        const p = of({
            system: {
                key: 'd20',
                data: { attackedWithLight: true, inspiration: true },
            },
        });

        expect(stateOf(OFFHAND.with(p, undefined))).toEqual({
            inspiration: true,
        });
    });

    it('never writes an empty state into a missing slot', () => {
        expect(INSPIRATION.patch(of({}), {})).toEqual({});
        expect(
            OFFHAND.patch(of({}), { attackedWithLight: undefined })
        ).toEqual({});
    });

    it('an already written slot stays even when it empties', () => {
        const p = of({
            system: { key: 'd20', data: { attackedWithLight: true } },
        });

        expect(
            OFFHAND.patch(p, { attackedWithLight: undefined }).system
        ).toEqual({ key: 'd20', data: {} });
    });
});

describe('withD20State', () => {
    it('returns the participant with the written state', () => {
        const next = OFFHAND.with(
            of({ system: { key: 'd20', data: { inspirationSpent: true } } }),
            { attackedWithLight: true }
        );

        expect(stateOf(next)).toEqual({
            inspirationSpent: true,
            attackedWithLight: true,
        });
    });
});

describe('state in ext (upgrade-on-read)', () => {
    it('reads the ext shape, and ext wins over the flat legacy fields', () => {
        const p = of({
            system: {
                key: 'd20',
                data: {
                    inspiration: true,
                    ext: {
                        deathsaves: SAVES,
                        inspiration: { spent: true },
                        offhand: { attackedWithLight: true },
                    },
                },
            },
        });

        expect(stateOf(p)).toEqual({
            deathSaves: SAVES,
            inspirationSpent: true,
            attackedWithLight: true,
        });
    });

    it('a write moves the flat field of its own module only', () => {
        const p = of({
            system: {
                key: 'd20',
                data: {
                    deathSaves: SAVES,
                    inspiration: true,
                    attackedWithLight: true,
                },
            },
        });

        const next = OFFHAND.with(p, { attackedWithLight: true });

        expect(next.battleData.system).toEqual({
            key: 'd20',
            data: {
                deathSaves: SAVES,
                inspiration: true,
                ext: { offhand: { attackedWithLight: true } },
            },
        });
        expect(stateOf(next)).toEqual(stateOf(p));
    });

    it('clearing a field is not undone by a legacy fallback', () => {
        const p = of({
            system: { key: 'd20', data: { deathSaves: SAVES } },
        });

        expect(stateOf(withD20State(p, { deathSaves: undefined }))).toEqual(
            {}
        );
    });
});
