import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    LEGACY_PARTICIPANTS,
    MAGIC_FIELDS,
    slotData,
} from '@/systems/wfrp/__tests__/rules/legacy-fixtures';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import {
    MAGIC,
    type MagicState,
    magicState,
    redactMagicSlot,
    withMagicState,
} from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

const OWN: readonly string[] = MAGIC_FIELDS;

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
        ).toEqual([...MAGIC_FIELDS]);
    });

    it.each(rows)('%s: reads from the flat fields', (_id, data) => {
        expect(magicState(withData(data))).toEqual(split(data).own);
    });

    it.each(rows)('%s: a write of the base keeps it', (_id, data) => {
        const next = withWfrpState(withData(data), { actLastRound: 9 });

        expect(magicState(next)).toEqual(split(data).own);
    });

    it.each(rows)(
        '%s: the first own write moves it into ext and leaves the rest alone',
        (_id, data) => {
            const { own, rest } = split(data);

            const next = withMagicState(withData(data), {
                channelledSl: 7,
            });

            expect(dataOf(next)).toEqual({
                ...rest,
                ext: { wfrpmagic: { ...own, channelledSl: 7 } },
            });
            expect(wfrpState(next)).toEqual(wfrpState(withData(data)));
        }
    );

    it('the upgrade gives the same state', () => {
        for (const [, data] of rows) {
            const { battleData } = withData(data);

            const { own, rest } = split(data);

            expect(MAGIC.upgrade(battleData).system?.data).toEqual({
                ...rest,
                ...(Object.keys(own).length > 0 && {
                    ext: { wfrpmagic: own },
                }),
            });
        }
    });
});

describe('a write', () => {
    it.each(MAGIC_FIELDS)('clears %s for good', (field) => {
        const [, data] = rows.find(([, d]) => field in d)!;

        const { [field]: _gone, ...left } = split(data).own;

        const next = withMagicState(withData(data), {
            [field]: undefined,
        });

        expect(magicState(next)).toEqual(left);
        expect(magicState(withMagicState(next, {}))).toEqual(left);
    });

    it('the last field takes the entry with it and keeps other modules', () => {
        const p = withData({
            sin: 1,
            ext: { wfrpmagic: { channelledNow: true }, other: { a: 1 } },
        });

        expect(dataOf(withMagicState(p, { channelledNow: undefined }))).toEqual({
            sin: 1,
            ext: { other: { a: 1 } },
        });
    });
});

const CAST = {
    spell: 'Bolt',
    sl: 2,
    at: { x: 1, y: 2 },
    targets: [{ x: 3, y: 4 }],
    critBonus: 'totalPower',
} as const;

const HELD = { castId: 'c:ward@1#0', spellName: 'Ward', cn: 6 };

it('drops broken values and keeps the rest', () => {
    const read = (entry: object): MagicState =>
        magicState(withData({ ext: { wfrpmagic: entry } }));

    expect(
        read({
            channelledSl: 'many',
            miscastSl: Number.NaN,
            malignant: 'yes',
            noMagicThisTurn: 1,
            channelledNow: true,
            lastCast: { spell: 'Bolt' },
            dispelProgress: { targetId: 'a', castId: 'b' },
            dispelRound: 3,
            held: [HELD, { ...HELD, cn: '6' }, 'Ward'],
        })
    ).toEqual({ channelledNow: true, dispelRound: 3, held: [HELD] });
    expect(read({ held: 'Ward' })).toEqual({});

    expect(
        read({
            lastCast: {
                ...CAST,
                at: { x: 1 },
                targets: [{ x: 3, y: 4 }, { x: 'a' }],
                critBonus: 'fury',
            },
        })
    ).toEqual({
        lastCast: { spell: 'Bolt', sl: 2, targets: [{ x: 3, y: 4 }] },
    });
    expect(read({ lastCast: CAST })).toEqual({ lastCast: CAST });
});

describe('what the other side sees', () => {
    const slot = { key: 'wfrp', data: { critWounds: 1 } };

    const full = {
        key: 'wfrp',
        data: {
            critWounds: 1,
            ext: {
                wfrpmagic: {
                    channelledSl: 5,
                    malignant: true,
                    lastCast: CAST,
                    held: [HELD],
                },
            },
        },
    };

    it('everything but the size of the held pool and the cells of the last spell', () => {
        const { at: _at, targets: _targets, ...open } = CAST;

        expect(redactMagicSlot(slot, 'battle', full)).toEqual({
            key: 'wfrp',
            data: {
                critWounds: 1,
                ext: {
                    wfrpmagic: {
                        malignant: true,
                        lastCast: open,
                        held: [HELD],
                    },
                },
            },
        });
        expect(
            JSON.stringify(
                redactMagicSlot(slot, 'battle', {
                    key: 'wfrp',
                    data: {
                        lastCast: { spell: 'Bolt', sl: 2, at: { x: 7, y: 7 } },
                    },
                })
            )
        ).not.toContain('"x"');
    });

    it('nothing is left of a caster who only holds a pool', () => {
        const only = {
            key: 'wfrp',
            data: { ext: { wfrpmagic: { channelledSl: 5 } } },
        };

        expect(redactMagicSlot(slot, 'battle', only)).toEqual(slot);
        expect(redactMagicSlot(slot, 'abilities', full)).toBe(slot);
    });
});
