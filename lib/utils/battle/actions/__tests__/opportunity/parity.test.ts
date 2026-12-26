/** Every way of producing attacks of opportunity plays as the module did, `differs` apart: `recorded.json` was written by it */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { Base } from '../../../attack/__tests__/counter-blow/kit';
import { type Case, casesOf, fightOf, struck } from './cases';
import { MECHANIC_WAY, MODULE_WAY, type Way } from './kit';
import { nothingSeen, playRandom, type Seen } from './random';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';

const WAYS: Way[] = [MODULE_WAY, MECHANIC_WAY];

const BASES: Base[] = ['dnd5e', 'homm'];

const FIGHTS = 200;

const FILE = path.join(__dirname, 'recorded.json');

const RECORD = !!process.env.RECORD_OPPORTUNITY;

type Story = {
    hash: string;
    steps: ReturnType<Awaited<ReturnType<typeof fightOf>>['story']>;
};

type Recorded = Record<
    Base,
    { cases: Record<string, Story>; random: string[] }
>;

const recorded = {
    dnd5e: { cases: {}, random: [] },
    homm: { cases: {}, random: [] },
} as Recorded;

beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
});

afterAll(() => {
    if (RECORD) writeFileSync(FILE, `${toJson(recorded)}\n`);
});

/** One line per step and per hash keeps the record short and diffable */
function toJson(all: Recorded): string {
    const bases = BASES.map((base) => {
        const cases = Object.entries(all[base].cases).map(
            ([name, { hash, steps }]) =>
                `${JSON.stringify(name)}:{"hash":"${hash}","steps":[\n${steps
                    .map((s) => JSON.stringify(s))
                    .join(',\n')}]}`
        );

        return `"${base}":{"cases":{\n${cases.join(',\n')}},\n"random":${JSON.stringify(all[base].random)}}`;
    });

    return `{${bases.join(',\n')}}`;
}

const expected = async (): Promise<Recorded> =>
    (await import('./recorded.json')).default as unknown as Recorded;

describe.each(WAYS)('attacks of opportunity by the $name', (way) => {
    describe.each(BASES)('in %s', (base) => {
        let cases: Case[];

        it('plays the table as recorded', async () => {
            cases = await casesOf(way, base);

            const stories: Record<string, Story> = {};

            for (const c of cases) {
                const f = await fightOf(way, base, c);

                const differs = way.differs?.[c.name];

                for (const [id, count] of Object.entries(
                    differs?.strikes ?? c.strikes
                ))
                    expect.soft(struck(f, id), `${c.name}: ${id}`).toBe(count);

                if (c.ends)
                    expect.soft(f.places.at(-1)?.[0].at, c.name).toBe(c.ends);

                stories[c.name] = { hash: f.digest(), steps: f.story() };
            }

            expect(Object.keys(stories)).toHaveLength(cases.length);

            if (RECORD) {
                if (way === MODULE_WAY) recorded[base].cases = stories;

                return;
            }

            const before = (await expected())[base].cases;

            // a named difference that no longer differs must leave the list
            for (const name of Object.keys(way.differs ?? {}))
                expect(stories[name], name).not.toEqual(before[name]);

            const same = (all: Record<string, Story>) =>
                Object.fromEntries(
                    Object.entries(all).filter(([name]) => !way.differs?.[name])
                );

            expect(same(stories)).toEqual(same(before));
        });

        it(`plays ${FIGHTS} random fights as recorded`, async () => {
            const seen = nothingSeen();

            const hashes: string[] = [];

            for (let seed = 1; seed <= FIGHTS; seed++)
                hashes.push((await playRandom(way, base, seed, seen)).digest());

            console.info(way.name, base, JSON.stringify(seen));

            // the comparison must not pass for want of anything to compare
            const floor: Partial<Seen> = {
                opportunity: 300,
                provoked: 40,
                stopped: 40,
                moves: 1500,
                attacks: 800,
                summonStrikes: 10,
                disengaged: 50,
            };

            for (const key of Object.keys(floor) as (keyof Seen)[])
                expect
                    .soft(seen[key], key)
                    .toBeGreaterThanOrEqual(floor[key] ?? 0);

            if (RECORD) {
                if (way === MODULE_WAY) recorded[base].random = hashes;
            } else {
                const before = (await expected())[base].random;

                expect(
                    hashes.flatMap((h, i) => (h === before[i] ? [] : [i + 1])),
                    'seeds that play differently'
                ).toEqual([]);
            }
        }, 60_000);
    });
});
