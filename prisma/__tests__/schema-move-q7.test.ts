import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { prismaSchemaFiles } from '@/scripts/shared/db-target/prisma-schema-files';

const OWNER: Record<string, string> = {
    Career: 'systems/wfrpcareers.prisma',
    CareerBase: 'systems/wfrpcareers.prisma',
    Background: 'systems/d20.prisma',
    BackgroundBase: 'systems/d20.prisma',
    Skill: 'systems/skilltrees.prisma',
    SkillBase: 'systems/skilltrees.prisma',
    MainSkill: 'systems/skilltrees.prisma',
    MainSkillBase: 'systems/skilltrees.prisma',
};

const definitions = new Map<string, string[]>();

for (const file of prismaSchemaFiles()) {
    const rel = path
        .relative(path.resolve(__dirname, '../schema'), file)
        .split(path.sep)
        .join('/');

    const text = readFileSync(file, 'utf8');

    for (const m of text.matchAll(/^model (\w+) \{/gm))
        definitions.set(m[1], [...(definitions.get(m[1]) ?? []), rel]);
}

describe('Q7 schema move', () => {
    it.each(Object.entries(OWNER))(
        '%s is defined once, in %s',
        (model, file) => {
            expect(definitions.get(model)).toEqual([file]);
        }
    );

    it('no model is defined twice', () => {
        const dupes = [...definitions].filter(([, files]) => files.length > 1);

        expect(dupes).toEqual([]);
    });
});
