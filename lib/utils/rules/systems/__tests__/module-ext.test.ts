import { describe, expect, it } from 'vitest';

import { defineModuleExt, participantExt } from '../module-ext';
import { defineSlot, type SystemData } from '../slot';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { BattleParticipant } from '@/types/battle';

const HOST = defineSlot<SystemData>('sys', (raw) =>
    isRecord(raw) ? raw : undefined
);

interface Counter {
    used: number;
}

const parseCounter = (raw: unknown): Counter | undefined =>
    isRecord(raw) && typeof raw.used === 'number'
        ? { used: raw.used }
        : undefined;

const COUNTER = defineModuleExt(HOST, 'counter', { parse: parseCounter });

interface Flags {
    ready?: true;
    spent?: true;
}

const flagsOf = (ready: unknown, spent: unknown): Flags | undefined =>
    ready === true || spent === true
        ? {
              ...(ready === true && { ready: true as const }),
              ...(spent === true && { spent: true as const }),
          }
        : undefined;

const FLAGS = defineModuleExt<Flags>(HOST, 'flags', {
    parse: (raw) => (isRecord(raw) ? flagsOf(raw.ready, raw.spent) : undefined),
    legacy: {
        fields: ['flagReady', 'flagSpent'],
        read: (data) => flagsOf(data.flagReady, data.flagSpent),
    },
});

const slot = (data: unknown, key = 'sys') => ({ key, data });

describe('defineModuleExt read', () => {
    it('reads its own entry of the host slot', () => {
        expect(COUNTER.read(slot({ ext: { counter: { used: 2 } } }))).toEqual({
            used: 2,
        });
        expect(COUNTER.module).toBe('counter');
    });

    it.each([
        ['no slot', undefined],
        ['a null slot', null],
        ['a slot of another key', slot({ ext: { counter: { used: 1 } } }, 'x')],
        ['data that is not an object', slot('broken')],
        ['ext that is not an object', slot({ ext: 5 })],
        ['no entry', slot({ ext: { flags: { ready: true } } })],
        ['an entry that does not parse', slot({ ext: { counter: 'broken' } })],
    ])('%s reads as undefined', (_, stored) =>
        expect(COUNTER.read(stored)).toBeUndefined()
    );

    it('falls back to the legacy flat fields only while the entry is absent', () => {
        expect(FLAGS.read(slot({ flagReady: true }))).toEqual({ ready: true });
        expect(
            FLAGS.read(
                slot({ flagReady: true, ext: { flags: { spent: true } } })
            )
        ).toEqual({ spent: true });
        expect(
            FLAGS.read(slot({ flagReady: true, ext: { flags: {} } }))
        ).toBeUndefined();
    });

    it('a legacy field that does not parse reads as undefined', () =>
        expect(FLAGS.read(slot({ flagReady: 'yes' }))).toBeUndefined());
});

describe('defineModuleExt write', () => {
    it("leaves other modules' entries, base fields and their flat fields as stored", () => {
        const prev = slot({
            hp: 3,
            zzz: { kept: true },
            flagReady: true,
            ext: { flags: 'broken', other: { a: 1 }, counter: { used: 1 } },
        });

        const before = structuredClone(prev);

        expect(COUNTER.write(prev, { used: 2 })).toStrictEqual(
            slot({
                hp: 3,
                zzz: { kept: true },
                flagReady: true,
                ext: { flags: 'broken', other: { a: 1 }, counter: { used: 2 } },
            })
        );
        expect(prev).toStrictEqual(before);
    });

    it('moves its own legacy fields into ext', () => {
        const next = FLAGS.write(slot({ hp: 3, flagReady: true }), {
            ready: true,
            spent: true,
        });

        expect(next).toStrictEqual(
            slot({ hp: 3, ext: { flags: { ready: true, spent: true } } })
        );
        expect(FLAGS.read(next)).toEqual({ ready: true, spent: true });
    });

    it('undefined removes the entry together with its legacy fields', () => {
        const next = FLAGS.write(
            slot({
                hp: 3,
                flagReady: true,
                ext: { flags: { spent: true }, counter: { used: 1 } },
            }),
            undefined
        );

        expect(next).toStrictEqual(
            slot({ hp: 3, ext: { counter: { used: 1 } } })
        );
        expect(FLAGS.read(next)).toBeUndefined();
    });

    it('the last entry takes ext with it, the slot stays', () =>
        expect(
            COUNTER.write(slot({ ext: { counter: { used: 1 } } }), undefined)
        ).toStrictEqual(slot({})));

    it('a field set to undefined is dropped; a value with no fields left counts as undefined', () => {
        const prev = slot({ ext: { flags: { ready: true } } });

        expect(
            FLAGS.write(prev, { ready: undefined, spent: true })
        ).toStrictEqual(slot({ ext: { flags: { spent: true } } }));
        expect(FLAGS.write(prev, { ready: undefined })).toStrictEqual(slot({}));
    });

    it('creates a slot for a value only', () => {
        expect(COUNTER.write(undefined, { used: 0 })).toStrictEqual(
            slot({ ext: { counter: { used: 0 } } })
        );
        expect(COUNTER.write(undefined, undefined)).toBeUndefined();
        expect(FLAGS.write(undefined, {})).toBeUndefined();
    });

    it('never touches a slot of another key', () => {
        const foreign = slot({ hp: 1 }, 'x');

        expect(COUNTER.write(foreign, { used: 1 })).toBe(foreign);
        expect(COUNTER.write(foreign, undefined)).toBe(foreign);
    });

    it('replaces data that is not an object only when there is a value', () => {
        const broken = slot('broken');

        expect(COUNTER.write(broken, undefined)).toBe(broken);
        expect(COUNTER.write(broken, { used: 1 })).toStrictEqual(
            slot({ ext: { counter: { used: 1 } } })
        );
    });

    it('two hosts keep the same module apart', () => {
        const other = defineModuleExt({ key: 'x' }, 'counter', {
            parse: parseCounter,
        });

        expect(
            other.read(COUNTER.write(undefined, { used: 1 }))
        ).toBeUndefined();
    });
});

describe('participantExt', () => {
    const counter = participantExt(COUNTER);

    const flags = participantExt(FLAGS);

    const of = (
        system?: BattleParticipant['battleData']['system']
    ): BattleParticipant => {
        const p = makeParticipant({ id: 'p' });

        return { ...p, battleData: { ...p.battleData, system } };
    };

    it('reads and writes the slot of a participant', () => {
        const p = of(slot({ flagReady: true }));

        const next = counter.with(p, { used: 1 });

        expect(counter.of(p)).toBeUndefined();
        expect(counter.of(next)).toEqual({ used: 1 });
        expect(flags.of(next)).toEqual({ ready: true });
        expect(next).toEqual({
            ...p,
            battleData: {
                ...p.battleData,
                system: slot({
                    flagReady: true,
                    ext: { counter: { used: 1 } },
                }),
            },
        });
    });

    it('patch holds the slot alone, and nothing when no slot appears', () => {
        expect(counter.patch(of(), { used: 1 })).toStrictEqual({
            system: slot({ ext: { counter: { used: 1 } } }),
        });
        expect(counter.patch(of(), undefined)).toStrictEqual({});
    });

    it('upgrade moves the legacy fields and changes nothing the second time', () => {
        const { battleData } = of(
            slot({ hp: 3, flagSpent: true, ext: { counter: { used: 1 } } })
        );

        const once = flags.upgrade(battleData);

        expect(once).toEqual({
            ...battleData,
            system: slot({
                hp: 3,
                ext: { counter: { used: 1 }, flags: { spent: true } },
            }),
        });
        expect(flags.upgrade(once)).toEqual(once);
    });

    it('upgrade leaves a missing slot and a foreign one alone', () => {
        const missing = of().battleData;

        const foreign = of(slot({ flagSpent: true }, 'x')).battleData;

        expect(flags.upgrade(missing)).toEqual(missing);
        expect(flags.upgrade(foreign)).toEqual(foreign);
    });
});
