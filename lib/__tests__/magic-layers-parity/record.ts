// Recorded in the tree before stage 3b with MAGIC_PARITY_RECORD=1, only compared since
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface BattleRecord {
    participants: string;
    journal: string;
    rng: string;
    sheets: string;
    draws: number;
    casts: number;
    refused: number;
    windows: number;
    /** Readable steps, kept for the first seeds only */
    steps?: string[];
}

export const recording = !!process.env.MAGIC_PARITY_RECORD;

const pathOf = (name: string) =>
    join(process.cwd(), 'lib/__tests__/magic-layers-parity', `${name}.json`);

export function recordFile(name: string) {
    const path = pathOf(name);

    const known: Record<string, BattleRecord> =
        !recording && existsSync(path)
            ? JSON.parse(readFileSync(path, 'utf8'))
            : {};

    const written: Record<string, BattleRecord> = {};

    return {
        /** What to compare with; while recording it is the battle itself */
        expected(key: string, got: BattleRecord): BattleRecord {
            written[key] = got;

            if (recording) return got;

            const found = known[key];

            if (!found) throw new Error(`no record of ${key}`);

            return found;
        },
        save(): void {
            if (!recording) return;

            const lines = Object.entries(written).map(
                ([key, r]) => `${JSON.stringify(key)}:${JSON.stringify(r)}`
            );

            writeFileSync(path, `{\n${lines.join(',\n')}\n}\n`);
        },
    };
}
