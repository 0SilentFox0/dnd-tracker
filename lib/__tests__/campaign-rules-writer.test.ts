import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');

const WRITER = 'lib/server/campaigns/rules-history/write.ts';

// the demo seed writes the rules of its own copy and clears their history
const EXEMPT = new Set([
    WRITER,
    'lib/server/demo/seed/build.ts',
    'lib/server/demo/seed/libraries.ts',
]);

const CALL = /\bcampaign\s*\.\s*(?:update|updateMany|upsert)\s*\(/g;

const RULES_KEY = /(?<![.\w])rules\s*[:,}]/;

function argumentsAt(source: string, start: number): string {
    let depth = 1;

    let at = start;

    for (; at < source.length && depth > 0; at++)
        if (source[at] === '(') depth++;
        else if (source[at] === ')') depth--;

    return source.slice(start, at);
}

const writesRules = (source: string): boolean =>
    [...source.matchAll(CALL)].some((call) =>
        RULES_KEY.test(argumentsAt(source, call.index + call[0].length))
    );

const sources = (dir: string): string[] =>
    fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(
        (entry) => {
            const file = `${dir}/${entry.name}`;

            if (entry.isDirectory())
                return entry.name === '__tests__' ? [] : sources(file);

            return /\.tsx?$/.test(entry.name) ? [file] : [];
        }
    );

describe('writers of campaign rules', () => {
    it('catches a write past the writer', () => {
        expect(
            writesRules(
                'await tx.campaign.update({ where: { id }, data: { rules } });'
            )
        ).toBe(true);
        expect(
            writesRules(
                'prisma.campaign.updateMany({ data: { ...(on && { rules: next }) } })'
            )
        ).toBe(true);
        expect(
            writesRules(
                'db.campaign.update({ data: { credits } }); save({ rules: 1 })'
            )
        ).toBe(false);
    });

    it('only the versioned writer updates campaigns.rules', () => {
        const offenders = ['lib', 'app', 'systems']
            .flatMap(sources)
            .filter(
                (file) =>
                    !EXEMPT.has(file) &&
                    writesRules(
                        fs.readFileSync(path.join(ROOT, file), 'utf8')
                    )
            );

        expect(offenders).toEqual([]);
    });
});
