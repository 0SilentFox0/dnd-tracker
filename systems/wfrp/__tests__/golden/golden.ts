import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';

import { textOf } from '@/lib/i18n/test/text';
import { flatSlots } from '@/scripts/sim/battle-sweep/diff-dumps';
import { normalised } from '@/scripts/sim/battle-sweep/dump';
import type { LogLine } from '@/types/text';

const fileOf = (name: string) => join(__dirname, 'data', `${name}.json`);

/** Module state reads the same flat or under `ext.<module>`; times and minted ids are out */
export const comparable = (value: unknown): unknown =>
    normalised(flatSlots(JSON.parse(JSON.stringify(value ?? null))));

/** Record again: UPDATE_GOLDEN=1 pnpm exec vitest run systems/wfrp/__tests__/golden */
export function expectGolden(name: string, value: unknown): void {
    const actual = comparable(value);

    if (process.env.UPDATE_GOLDEN)
        writeFileSync(fileOf(name), `${JSON.stringify(actual, null, 1)}\n`);

    expect(actual).toEqual(JSON.parse(readFileSync(fileOf(name), 'utf8')));
}

export const inBoth = (line: LogLine) => ({
    uk: textOf(line),
    en: textOf(line, 'en'),
});
