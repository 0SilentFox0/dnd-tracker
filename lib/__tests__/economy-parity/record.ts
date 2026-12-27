// Recorded on the tree before the action economy moved behind one seam, only compared since
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect } from 'vitest';

import type { Counts } from './coverage';
import { playBattle, type SystemSetup } from './random';

interface BattleRecord {
    steps: number;
    hashes: string;
}

export const recording = !!process.env.ECONOMY_PARITY_RECORD;

const limit = Number(process.env.ECONOMY_PARITY_SEEDS) || Infinity;

const HASH = 8;

const pathOf = (file: string) =>
    join(process.cwd(), 'lib/__tests__/economy-parity', `${file}.json`);

const readRecords = (file: string): Record<string, BattleRecord> =>
    existsSync(pathOf(file))
        ? JSON.parse(readFileSync(pathOf(file), 'utf8'))
        : {};

/** `<system>:<seed>`: the whole picture of every step, to diff two trees */
async function dump(setup: SystemSetup) {
    const [name, seed] = (process.env.ECONOMY_PARITY_DUMP ?? '').split(':');

    if (name !== setup.name) return;

    const steps = await playBattle(setup, Number(seed), {}, true);

    const path = join(tmpdir(), `economy-${name}-${seed}.json`);

    writeFileSync(
        path,
        `[\n${steps.map((s) => `{"label":${JSON.stringify(s.label)},"state":${s.state}}`).join(',\n')}\n]\n`
    );
    console.info('dumped', path);
}

function difference(
    want: BattleRecord,
    labels: string[],
    got: BattleRecord
): string | null {
    if (want.hashes === got.hashes && want.steps === got.steps) return null;

    let step = 0;

    while (
        step < labels.length &&
        want.hashes.slice(step * HASH, (step + 1) * HASH) ===
            got.hashes.slice(step * HASH, (step + 1) * HASH)
    )
        step++;

    return `step ${step} (${labels[step] ?? 'the battle got shorter'}), ${got.steps} steps of ${want.steps}`;
}

/** Plays every seed of every system and compares, or writes the records of this file anew */
export async function sameAsRecorded(
    file: string,
    setups: SystemSetup[]
): Promise<Record<string, Counts>> {
    const known = readRecords(file);

    const written: Record<string, BattleRecord> = {};

    const differing: string[] = [];

    const totals: Record<string, Counts> = {};

    for (const setup of setups) {
        const counts: Counts = (totals[setup.name] = {});

        await dump(setup);

        for (let seed = 1; seed <= Math.min(setup.seeds, limit); seed++) {
            const steps = await playBattle(setup, seed, counts);

            const got = {
                steps: steps.length,
                hashes: steps.map((s) => s.hash).join(''),
            };

            const key = `${setup.name}:${seed}`;

            written[key] = got;

            if (recording) continue;

            const want = known[key];

            if (!want) throw new Error(`no record of ${key}`);

            const found = difference(
                want,
                steps.map((s) => s.label),
                got
            );

            if (found) differing.push(`${key}: ${found}`);
        }
    }

    if (recording) {
        const lines = Object.entries(written).map(
            ([key, r]) => `${JSON.stringify(key)}:${JSON.stringify(r)}`
        );

        writeFileSync(pathOf(file), `{\n${lines.join(',\n')}\n}\n`);
    }

    expect(differing.slice(0, 10)).toEqual([]);

    return totals;
}
