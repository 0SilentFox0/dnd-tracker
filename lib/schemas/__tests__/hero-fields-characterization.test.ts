import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';

import { DemoPackSchema } from '@/lib/schemas/content/demo-pack';
import {
    createFeatSchema,
    updateFeatSchema,
} from '@/lib/schemas/content/feats';
import {
    createRaceSchema,
    updateRaceSchema,
} from '@/lib/schemas/content/races';
import { createCharacterSchema } from '@/lib/server/characters/core/input/create-character-schema';
import { updateCharacterSchema } from '@/lib/server/characters/core/input/update-character-schema';
import { buildOpenApi } from '@/lib/server/content/schema/openapi';

const choice = {
    id: 'style',
    label: 'Style',
    kind: 'option',
    options: [{ id: 'a', name: 'A', requires: ['b'] }],
    grant: { uses: 0, rest: 'x' },
};

const hero = {
    name: 'H',
    type: 'player',
    controlledBy: 'u',
    classes: [
        { classId: 'c', level: 3, choices: { style: [{ id: 'a' }] } },
        { classId: 'c', level: 0, choices: { 'Bad Key': [{}] } },
    ],
    backgroundId: '',
    backgroundChoices: { x: [{ id: '', picks: { y: [{ id: 1 }] } }] },
    raceChoices: { x: [{ id: 'a', picks: { y: [{ id: 'b' }] } }] },
    feats: [{ id: 'f', source: 'other' }, { source: 'dm' }],
};

const good = {
    name: 'H',
    type: 'player',
    controlledBy: 'u',
    classes: [{ classId: 'c', subclassId: null, level: 3, extra: 1 }],
    backgroundId: 'b',
    backgroundFeatPicks: {},
    feats: [{ id: 'f', source: 'origin', picks: {} }],
};

const repeated = {
    ...good,
    classes: [
        { classId: 'c', level: 1 },
        { classId: 'c', level: 2 },
    ],
};

const race = {
    name: 'R',
    choices: [
        choice,
        { ...choice, lineage: true, atCreation: true, count: { scale: '' } },
    ],
};

const feat = {
    name: 'F',
    type: 'nope',
    prerequisite: {
        level: 99,
        scores: { abilities: [], min: 0 },
        manualText: [''],
        text: 1,
    },
    choices: [{ id: 'x', label: 'x', kind: 'feat' }],
};

const cases: [string, ZodType, unknown][] = [
    ['create broken', createCharacterSchema, hero],
    ['create good', createCharacterSchema, good],
    ['create repeated class', createCharacterSchema, repeated],
    ['update broken', updateCharacterSchema, hero],
    ['update good', updateCharacterSchema, good],
    ['race create', createRaceSchema, race],
    ['race update', updateRaceSchema, race],
    ['feat create', createFeatSchema, feat],
    ['feat create empty', createFeatSchema, { name: 'F' }],
    ['feat update', updateFeatSchema, feat],
    [
        'demo hero',
        DemoPackSchema.shape.heroes.element,
        { choices: 'x', backgroundChoices: 1, raceChoices: { A: 1 } },
    ],
];

const sorted = (v: unknown): unknown =>
    Array.isArray(v)
        ? v.map(sorted)
        : v && typeof v === 'object'
          ? Object.fromEntries(
                Object.entries(v)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([k, x]) => [k, sorted(x)])
            )
          : v;

describe('the fields the bases give the core schemas', () => {
    it.each(cases)('%s answers as before', (_, schema, body) => {
        const result = schema.safeParse(body);

        expect(
            result.success ? result.data : result.error.issues
        ).toMatchSnapshot();
    });

    it('the OpenAPI document reads the same', () => {
        expect(
            createHash('sha256')
                .update(JSON.stringify(sorted(buildOpenApi())))
                .digest('hex')
        ).toMatchSnapshot();
    });
});
