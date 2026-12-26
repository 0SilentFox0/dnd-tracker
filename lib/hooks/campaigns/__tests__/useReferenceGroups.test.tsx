// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useReferenceGroups } from '../useReferenceGroups';

import type {
    ArtifactForReference,
    ClassForReference,
    SectionTab,
    SkillForReference,
    SpellForReference,
} from '@/types/info-reference';

const skill = (id: string, branch: string | null, color: string | null) =>
    ({
        id,
        name: id,
        mainSkillName: branch,
        mainSkillColor: color,
    }) as SkillForReference;

const spell = (id: string, groupName: string | null) =>
    ({ id, name: id, groupName }) as SpellForReference;

const artifact = (id: string, setName: string | null) =>
    ({ id, name: id, setName }) as ArtifactForReference;

const lists = {
    classes: [{ id: 'c1', name: 'c1' } as ClassForReference],
    skills: [
        skill('s1', null, null),
        skill('s2', 'Water', '#00f'),
        skill('s3', 'Air', '#eee'),
        skill('s4', 'Water', '#0ff'),
    ],
    spells: [spell('p1', 'Fire'), spell('p2', null)],
    artifacts: [artifact('a1', 'Dragon')],
};

const groupsOf = (
    section: SectionTab,
    over: Partial<typeof lists> & { limit?: number } = {}
) =>
    renderHook(() =>
        useReferenceGroups({ limit: 2, ...lists, ...over, section })
    ).result.current;

const shape = (r: ReturnType<typeof groupsOf>) =>
    r.groups.map((g) => [g.key, g.entries.map((e) => e.key), g.total]);

describe('useReferenceGroups', () => {
    it('all: one group a kind, cut to the limit, the total is the whole list', () => {
        expect(shape(groupsOf('all'))).toEqual([
            ['classes', ['class:c1'], 1],
            ['skills', ['skill:s1', 'skill:s2'], 4],
            ['spells', ['spell:p1', 'spell:p2'], 2],
            ['artifacts', ['artifact:a1'], 1],
        ]);
    });

    it('all: a kind without entries has no group', () => {
        expect(
            groupsOf('all', { classes: [], spells: [] }).groups.map(
                (g) => g.key
            )
        ).toEqual(['skills', 'artifacts']);
    });

    it('skills: branches by name, those without a branch last, the first skill gives the colour', () => {
        const { groups } = groupsOf('skills');

        expect(
            groups.map((g) => [g.title, g.accent, g.entries.length])
        ).toEqual([
            ['Air', '#eee', 1],
            ['Water', '#00f', 2],
            ['gameTerms.ungrouped.branch', undefined, 1],
        ]);
    });

    it('spells and artifacts: groups of their own section, not cut to the limit', () => {
        const spells = groupsOf('spells', {
            spells: ['x', 'y', 'z'].map((id) => spell(id, 'Fire')),
        });

        expect(shape(spells)).toEqual([
            ['spells:Fire', ['spell:x', 'spell:y', 'spell:z'], 3],
        ]);
        expect(shape(groupsOf('artifacts'))).toEqual([
            ['artifacts:Dragon', ['artifact:a1'], 1],
        ]);
    });

    it('an empty section has no groups', () => {
        expect(groupsOf('classes', { classes: [] }).groups).toEqual([]);
    });

    it('visible follows the groups, byKey and the totals know every entry', () => {
        const r = groupsOf('spells');

        expect(r.visible.map((e) => e.key)).toEqual(['spell:p1', 'spell:p2']);
        expect(r.byKey.get('skill:s4')?.item.name).toBe('s4');
        expect(r.totals).toEqual({
            all: 8,
            classes: 1,
            skills: 4,
            spells: 2,
            artifacts: 1,
        });
    });
});
