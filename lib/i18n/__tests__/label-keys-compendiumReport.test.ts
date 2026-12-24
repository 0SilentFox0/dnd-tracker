import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe } from 'vitest';

import { expectLabelKeys } from '../test/label-keys';

import type { SpellBlocker } from '@/systems/d20/server/compendium/adapters/spell-derive';

const SOURCE_ROOTS = [
    'lib/server/compendium-import',
    'systems/d20/server/compendium',
];

const sourceFiles = () =>
    SOURCE_ROOTS.flatMap((root) =>
        (readdirSync(root, { recursive: true }) as string[])
            .filter((f) => f.endsWith('.ts') && !f.includes('__tests__'))
            .map((f) => join(root, f))
    );

const BLOCKERS: SpellBlocker[] = [
    'SUMMON',
    'BUFF_OR_TRANSFORM',
    'WEAPON',
    'VARIABLE_DAMAGE',
    'SELF_DAMAGE',
    'ZONE_OR_TRIGGER',
    'UNSUPPORTED_CONDITION',
    'UNMODELED_EFFECT',
];

const codes = new Set<string>([
    'default',
    'SOURCE_REQUIRED',
    'NAME_REQUIRED',
    ...BLOCKERS.map((b) => `MANUAL_SPELL_${b}`),
]);

for (const file of sourceFiles())
    for (const match of readFileSync(file, 'utf8').matchAll(
        /issue\(\s*'([A-Z_]+)'/g
    ))
        codes.add(match[1]);

describe('compendiumReport label keys', () => {
    expectLabelKeys('compendiumReport', 'issues', [...codes]);
    expectLabelKeys('compendiumReport', 'derived.size', [
        'F',
        'D',
        'T',
        'S',
        'M',
        'L',
        'H',
        'G',
    ]);
    expectLabelKeys('compendiumReport', 'derived.sense', [
        'darkvision',
        'blindsight',
        'tremorsense',
        'truesight',
    ]);
    expectLabelKeys('compendiumReport', 'derived.movement', [
        'swim',
        'fly',
        'climb',
        'burrow',
    ]);
    expectLabelKeys('compendiumReport', 'derived.ability', [
        'strength',
        'dexterity',
        'constitution',
        'intelligence',
        'wisdom',
        'charisma',
    ]);
    expectLabelKeys('compendiumReport', 'derived.coin', ['gp', 'sp', 'cp']);
    expectLabelKeys('compendiumReport', 'derived.rider', [
        'push',
        'terrain',
        'vulnerability',
        'speed',
        'choice',
        'reaction',
        'hold',
        'conditions',
    ]);
});
