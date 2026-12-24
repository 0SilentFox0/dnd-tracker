import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    LEGACY_PARTICIPANTS,
    PSYCHOLOGY_FIELDS,
    slotData,
} from '@/systems/wfrp/__tests__/rules/legacy-fixtures';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import {
    PSYCHOLOGY,
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';

const OWN: readonly string[] = PSYCHOLOGY_FIELDS;

const withData = (data: Record<string, unknown>): BattleParticipant => {
    const p = makeParticipant({ id: 'p' });

    return {
        ...p,
        battleData: { ...p.battleData, system: { key: 'wfrp', data } },
    };
};

const dataOf = (p: BattleParticipant) => p.battleData.system?.data;

const split = (data: Record<string, unknown>) => {
    const part = (own: boolean) =>
        Object.fromEntries(
            Object.entries(data).filter(([k]) => OWN.includes(k) === own)
        );

    return { own: part(true), rest: part(false) };
};

const rows = LEGACY_PARTICIPANTS.map(
    (row) => [row.columns.id, slotData(row)] as const
);

describe('the state of a battle saved before the module', () => {
    it('the rows hold every field', () => {
        expect(
            [...new Set(rows.flatMap(([, d]) => Object.keys(split(d).own)))].sort()
        ).toEqual([...PSYCHOLOGY_FIELDS]);
    });

    it.each(rows)('%s: reads from the flat fields', (_id, data) => {
        expect(psychologyState(withData(data))).toEqual(split(data).own);
    });

    it.each(rows)('%s: a write of the base keeps it', (_id, data) => {
        const next = withWfrpState(withData(data), { actLastRound: 9 });

        expect(psychologyState(next)).toEqual(split(data).own);
    });

    it.each(rows)(
        '%s: the first own write moves it into ext and leaves the rest alone',
        (_id, data) => {
            const { own, rest } = split(data);

            const next = withPsychologyState(withData(data), {
                hatredKill: 'Orcs',
            });

            expect(dataOf(next)).toEqual({
                ...rest,
                ext: { wfrppsychology: { ...own, hatredKill: 'Orcs' } },
            });
            expect(wfrpState(next)).toEqual(wfrpState(withData(data)));
        }
    );

    it('the upgrade gives the same state', () => {
        for (const [, data] of rows) {
            const { battleData } = withData(data);

            const { own, rest } = split(data);

            expect(PSYCHOLOGY.upgrade(battleData).system?.data).toEqual({
                ...rest,
                ...(Object.keys(own).length > 0 && {
                    ext: { wfrppsychology: own },
                }),
            });
        }
    });
});

describe('a write', () => {
    it.each(PSYCHOLOGY_FIELDS)('clears %s for good', (field) => {
        const [, data] = rows.find(([, d]) => field in d)!;

        const { [field]: _gone, ...left } = split(data).own;

        const next = withPsychologyState(withData(data), {
            [field]: undefined,
        });

        expect(psychologyState(next)).toEqual(left);
        expect(psychologyState(withPsychologyState(next, {}))).toEqual(left);
    });

    it('the last field takes the entry with it and keeps other modules', () => {
        const p = withData({
            sin: 1,
            ext: { wfrppsychology: { frenzy: true }, other: { a: 1 } },
        });

        expect(dataOf(withPsychologyState(p, { frenzy: undefined }))).toEqual({
            sin: 1,
            ext: { other: { a: 1 } },
        });
    });
});

it('drops broken values and keeps the rest', () => {
    const p = withData({
        ext: {
            wfrppsychology: {
                psychologyTested: { fear: 1, terror: 'x' },
                fear: { a: { rating: 1, sl: 0, round: 1 }, b: { rating: 1 } },
                compelled: { x: { group: 'Orcs' } },
                frenzy: 'yes',
                frenzyTried: Number.NaN,
                hatredKill: 3,
            },
        },
    });

    expect(psychologyState(p)).toEqual({
        psychologyTested: { fear: 1 },
        fear: { a: { rating: 1, sl: 0, round: 1 } },
    });
});
