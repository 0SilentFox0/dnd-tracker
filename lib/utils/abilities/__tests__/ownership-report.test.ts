import { describe, expect, it } from 'vitest';

import { partsOf, rowViolations } from '@/lib/utils/abilities/ownership-report';
import { OWNERSHIP_TABLES } from '@/lib/utils/abilities/ownership-report';
import { composition } from '@/lib/utils/rules/systems/catalog';

const BARE = composition({ key: 'dnd5e', modules: [] });

const HOMM = composition({ key: 'homm' });

const WFRP = composition({ key: 'wfrp' });

const passive = { id: 'a', name: 'A', trigger: { event: 'passive' } };

const row = (
    effects: unknown[],
    extra: Record<string, unknown> = {},
    table = 'units'
) => ({
    table,
    id: 'r1',
    data: { abilities: [{ ...passive, effects }], ...extra },
});

describe('rowViolations', () => {
    it('core effects pass anywhere', () => {
        expect(rowViolations(row([{ kind: 'note', text: 'x' }]), BARE)).toEqual(
            []
        );
    });

    it('a module flag and effect need their module', () => {
        const data = {
            abilities: [
                {
                    ...passive,
                    effects: [
                        {
                            kind: 'flag',
                            flag: 'deathSaveAdvantage',
                            percent: 10,
                        },
                    ],
                },
                {
                    id: 'b',
                    name: 'B',
                    trigger: { event: 'action' },
                    effects: [{ kind: 'stabilize' }],
                },
            ],
        };

        const morale = { table: 'units', id: 'r1', data };

        expect(
            rowViolations(morale, BARE).map((v) => [v.path, v.kind, v.reason])
        ).toEqual([
            ['abilities[0].effects[0]', 'flag:deathSaveAdvantage', 'effect'],
            ['abilities[1].effects[0]', 'stabilize', 'effect'],
        ]);
        expect(
            rowViolations(morale, HOMM).filter((v) => v.reason === 'effect')
        ).toEqual([]);
    });

    it('looks inside randomOf options', () => {
        const v = rowViolations(
            row([
                {
                    kind: 'randomOf',
                    options: [{ kind: 'stabilize' }],
                },
            ]),
            BARE
        );

        expect(v).toContainEqual(
            expect.objectContaining({
                path: 'abilities[0].effects[0].options[0]',
                kind: 'stabilize',
                reason: 'effect',
            })
        );
    });

    it('formula variable of an inactive module is a violation', () => {
        const effects = [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: { formula: 'wsb + 1' },
            },
        ];

        expect(rowViolations(row(effects), BARE)).toContainEqual(
            expect.objectContaining({ kind: 'wsb', reason: 'variable' })
        );
        expect(
            rowViolations(row(effects), WFRP).filter(
                (v) => v.reason === 'variable'
            )
        ).toEqual([]);
    });

    it('wfrp effects are outside dnd5e but inside wfrp', () => {
        expect(
            rowViolations(row([{ kind: 'wfrpWard', value: 9 }]), BARE).filter(
                (v) => v.reason === 'effect'
            )
        ).toHaveLength(1);
        expect(
            rowViolations(row([{ kind: 'wfrpWard', value: 9 }]), WFRP).filter(
                (v) => v.reason === 'effect'
            )
        ).toEqual([]);
    });

    it('skill and artifact-set rows need their module', () => {
        const data = {
            abilities: [{ ...passive, effects: [{ kind: 'note', text: 'x' }] }],
        };

        expect(
            rowViolations(
                { table: 'skills', id: 's', source: 'skill', data },
                BARE
            )
        ).toContainEqual(
            expect.objectContaining({ reason: 'source', kind: 'skill' })
        );
        expect(
            rowViolations(
                { table: 'skills', id: 's', source: 'skill', data },
                HOMM
            )
        ).toEqual([]);
        expect(
            rowViolations(
                {
                    table: 'artifact_sets',
                    id: 's',
                    source: 'artifactSet',
                    data: { abilities: [] },
                },
                BARE
            )
        ).toEqual([]);
    });

    it('reports rows that fail the ability schema without touching them', () => {
        expect(rowViolations(row([{ kind: 'nope' }]), HOMM)).toContainEqual(
            expect.objectContaining({ path: 'abilities[0]', reason: 'schema' })
        );
    });
});

describe('partsOf', () => {
    it('class abilities live in features and subclass features', () => {
        const parts = partsOf('classes', {
            features: [{ abilities: [1] }],
            subclasses: [{ features: [{ abilities: [2] }] }],
        });

        expect(parts.map((p) => p.path)).toEqual([
            'features[0].abilities',
            'subclasses[0].features[0].abilities',
        ]);
    });

    it('spells carry a bare effect list', () => {
        expect(partsOf('spells', { spellEffects: [{ kind: 'heal' }] })).toEqual(
            [
                {
                    path: 'spellEffects',
                    abilities: [{ effects: [{ kind: 'heal' }] }],
                },
            ]
        );
    });
});

describe('OWNERSHIP_TABLES', () => {
    it('keeps the table list and order with module sources from the vocab', async () => {
        expect(OWNERSHIP_TABLES).toEqual([
            { table: 'skills', source: 'skill' },
            { table: 'artifact_sets', source: 'artifactSet' },
            { table: 'artifacts' },
            { table: 'races' },
            { table: 'feats' },
            { table: 'units' },
            { table: 'classes' },
            { table: 'spells' },
        ]);
    });
});
