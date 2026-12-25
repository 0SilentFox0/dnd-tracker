import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = path.join(process.cwd(), 'messages/uk');

describe('Ukrainian texts', () => {
    it('name wounds in Ukrainian', () => {
        const left = readdirSync(dir).flatMap((file) =>
            readFileSync(path.join(dir, file), 'utf8')
                .split('\n')
                .filter((line) => /(?<![{])\bWounds?\b/.test(line))
                .map((line) => `${file}: ${line.trim()}`)
        );

        expect(left).toEqual([]);
    });
});
