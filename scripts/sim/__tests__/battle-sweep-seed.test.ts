import { describe, expect, it } from 'vitest';

import { withKeyOrder } from '../battle-sweep/ordered-reads';
import { operationsFrom,pauseAnswer } from '../battle-sweep/profiles/module-actions';
import { parseSeed, seededSource } from '../battle-sweep/seeded-random';

const draw = (next: () => unknown, n = 5) => Array.from({ length: n }, next);

describe('battle-sweep --seed', () => {
    it('reads the flag before the environment and is off without both', () => {
        expect(parseSeed(['--seed', '3'], '9')).toBe(3);
        expect(parseSeed([], '9')).toBe(9);
        expect(parseSeed([], '')).toBeUndefined();
        expect(parseSeed([])).toBeUndefined();
    });

    it.each([[['--seed']], [['--seed', 'x']], [['--seed', '-1']]])(
        'rejects %j',
        (argv) => expect(() => parseSeed(argv)).toThrow()
    );

    it('gives one seed the same dice, ids and clock, another seed different ones', () => {
        const run = (seed: number) => {
            const source = seededSource(seed);

            source.restart('1|0');

            return [draw(source.random), draw(source.uuid), source.now()];
        };

        expect(run(1)).toEqual(run(1));
        expect(run(1)).not.toEqual(run(2));
    });

    it('keeps the dice of a step whatever the step before it drew', () => {
        const a = seededSource(1);

        const b = seededSource(1);

        for (const s of [a, b]) s.restart('1|0');

        draw(a.random, 7);

        for (const s of [a, b]) s.restart('1|1');

        expect(draw(a.random)).toEqual(draw(b.random));
    });

    it('takes ids from their own stream', () => {
        const a = seededSource(1);

        const b = seededSource(1);

        for (const s of [a, b]) s.restart('1|0');

        expect(draw(a.uuid)[0]).toMatch(
            /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/
        );
        expect(draw(a.random)).toEqual(draw(b.random));
    });
});

describe('battle-sweep ordered reads', () => {
    const ordered = (
        model: string,
        args: { where?: object; orderBy?: object | object[] }
    ) => withKeyOrder(model, args);

    it('adds the primary key after the order of the query', () => {
        expect(ordered('Unit', { where: { level: 1 } })).toEqual({
            where: { level: 1 },
            orderBy: [{ id: 'asc' }],
        });
        expect(ordered('Unit', { orderBy: { name: 'asc' } }).orderBy).toEqual([
            { name: 'asc' },
            { id: 'asc' },
        ]);
        expect(ordered('BattleSnapshot', {}).orderBy).toEqual([
            { battleId: 'asc' },
            { seq: 'asc' },
        ]);
    });
});

describe('battle-sweep module actions', () => {
    const offer = { reactorId: 'p', system: { label: 'x' }, dm: false };

    const battle = (offers: object[]) => ({
        pendingChoice: { kind: 'counter', windowId: 'w', offers },
        initiativeOrder: [{ basicInfo: { id: 'p', controlledBy: 'owner' } }],
    });

    it('answers a counter window as the owner of the reactor, else closes it', () => {
        expect(pauseAnswer(battle([offer]))).toMatchObject({
            label: 'counter-window',
            body: { action: 'react', windowId: 'w', reactorId: 'p' },
            as: 'owner',
        });
        expect(pauseAnswer(battle([{ ...offer, dm: true }]))?.as).toBe(
            undefined
        );
        expect(
            pauseAnswer(battle([{ ...offer, answer: 'pass' }]))?.body
        ).toEqual({ action: 'closeAll', windowId: 'w' });
    });

    it('spends a held die and leaves the critical effect to chance', () => {
        expect(
            pauseAnswer({
                pendingChoice: {
                    action: 'attack',
                    triggers: [{ key: 'c' }],
                    riders: [{ key: 'r' }],
                },
            })
        ).toMatchObject({
            label: 'crit-choice',
            body: { choices: { c: 'random' }, riders: { r: true } },
        });
        expect(pauseAnswer({ pendingChoice: null })).toBeNull();
    });

    it('starts every actor one operation further and tries them all', () => {
        const first = operationsFrom(0, { participantId: 'p' }).map((a) => a.name);

        const second = operationsFrom(1, { participantId: 'p' }).map((a) => a.name);

        expect(second).toEqual([...first.slice(1), first[0]]);
        expect(first).toEqual(
            expect.arrayContaining(['frenzy', 'channel', 'dispel', 'momentum'])
        );
    });
});
