import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
    collectTypeEscapes,
    countEscapes,
    typeEscapeProblems,
} from './helpers/type-escapes';

const exempt: Record<string, number> = JSON.parse(
    fs.readFileSync(
        path.resolve(__dirname, '../../ratchets/type-escapes-exempt.json'),
        'utf8'
    )
);

describe('type-escapes', () => {
    it('no file grows past its exempt entry and no entry is stale', () => {
        expect(typeEscapeProblems(collectTypeEscapes(), exempt)).toEqual([]);
    });

    it('counts each escape kind', () => {
        const code = `
            const a = x as never;
            const b = y as unknown as Foo;
            // eslint-disable-next-line no-console
            /* eslint-disable */
            import { fromJson, toInputJson } from '@/lib/utils/common/records/json';
            const c = fromJson<Foo>(row.foo) ?? fromJson(row.bar);
            const d = [toInputJson(c), toInputJsonObject({ c })];
            const e = unsafeCast<Foo>(c);
            const loose = <T>(v: unknown): T => v as T;
        `;

        expect(countEscapes(code)).toEqual({
            asNever: 1,
            asUnknownAs: 1,
            eslintDisable: 2,
            unsafeCast: 2,
            jsonCast: 4,
        });
    });

    it('reports growth and stale entries', () => {
        expect(
            typeEscapeProblems({ 'a.ts#asNever': 2 }, { 'a.ts#asNever': 1 })
        ).toHaveLength(1);

        expect(typeEscapeProblems({}, { 'a.ts#asNever': 1 })).toHaveLength(1);
    });
});
