import { describe, expect, expectTypeOf, it } from 'vitest';

import {
    FLAT_FIELDS,
    type FlatField,
    LEGACY_CHARACTERS,
    LEGACY_PARTICIPANTS,
    slotData,
} from './legacy-fixtures';

import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import type { WfrpParticipantState } from '@/systems/wfrp/rules/slots';
import { wfrpState } from '@/systems/wfrp/rules/state';
import { type FlatMagicField, magicState } from '@/systems/wfrpmagic/rules/state';
import {
    type PsychologyState,
    psychologyState,
} from '@/systems/wfrppsychology/rules/state';

const all = LEGACY_CHARACTERS.map((c) => readCharacteristics(c));

describe('participants-flat.json', () => {
    it('holds every flat field of the state', () => {
        const held = new Set(
            LEGACY_PARTICIPANTS.flatMap((row) => Object.keys(slotData(row)))
        );

        expect([...held].sort()).toEqual([...FLAT_FIELDS]);
        expectTypeOf<
            Exclude<
                | keyof WfrpParticipantState
                | keyof PsychologyState
                | FlatMagicField,
                FlatField
            >
        >().toBeNever();
    });

    it.each(LEGACY_PARTICIPANTS.map((row) => [row.columns.id, row] as const))(
        '%s reads back without loss and saves as the same row',
        (_id, row) => {
            const p = joinParticipant(row, 'b1');

            expect({
                ...wfrpState(p),
                ...psychologyState(p),
                ...magicState(p),
            }).toEqual(slotData(row));
            expect(hashJson(row.snapshot)).toBe(row.snapshotHash);
            expect(
                JSON.parse(
                    JSON.stringify(
                        splitParticipant(p, {
                            orderIndex: row.columns.orderIndex,
                            isPending: row.columns.isPending,
                        })
                    )
                )
            ).toEqual(row);
        }
    );
});

describe('characteristics.json', () => {
    it.each(
        LEGACY_CHARACTERS.filter((c) => !c.name.includes('before mutations'))
    )('$name: reads back without loss', ({ characteristics }) => {
        expect(readCharacteristics({ characteristics })).toEqual(
            characteristics
        );
    });

    it('holds every kind of ledger row, ticked, discounted and migrated ones too', () => {
        const ledger = all.flatMap((c) => c.ledger);

        expect([...new Set(ledger.map((e) => e.kind))].sort()).toEqual([
            'characteristic',
            'skill',
            'spell',
            'talent',
        ]);
        expect(ledger.some((e) => e.tick)).toBe(true);
        expect(ledger.some((e) => e.discount)).toBe(true);
        expect(ledger.some((e) => e.id.startsWith('w6-'))).toBe(true);
        expect(ledger.some((e) => e.to - e.from === 1)).toBe(true);
        expect(ledger.every((e) => e.cost > 0)).toBe(true);
    });

    it('holds every field of career, downtime and corruption', () => {
        const held = (key: 'career' | 'downtime' | 'corruption') =>
            [...new Set(all.flatMap((c) => Object.keys(c[key] ?? {})))].sort();

        expect(held('career')).toEqual([
            'careerId',
            'lastChange',
            'standingLoss',
            'ticks',
            'tier',
        ]);
        expect(held('downtime')).toEqual([
            'ailments',
            'endeavour',
            'endeavours',
            'lastPeriod',
            'training',
        ]);
        expect(held('corruption')).toEqual([
            'last',
            'mutations',
            'points',
            'soulLost',
        ]);
    });

    it('reads the old corruption forms', () => {
        const texts = all.flatMap((c) =>
            (c.corruption?.mutations ?? []).map((m) => typeof m.text)
        );

        expect([...new Set(texts)].sort()).toEqual(['object', 'string']);
        expect(all.at(-1)?.corruption).toEqual({ points: 4, mutations: [] });
    });
});
