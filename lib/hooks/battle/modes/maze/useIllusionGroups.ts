'use client';

import { useState } from 'react';

import type { IllusionDisguise, IllusionGroup } from '@/types/battle/grid';

export interface IllusionHero {
    id: string;
    name: string;
}

export interface IllusionMember {
    id: string;
    disguise: IllusionDisguise | null;
}

interface GroupRow {
    heroes: IllusionMember[];
}

interface Params {
    open: boolean;
    heroes: IllusionHero[];
    groups: IllusionGroup[];
}

const EMPTY_MEMBER: IllusionMember = { id: '', disguise: null };

const EMPTY_GROUP: GroupRow = { heroes: [EMPTY_MEMBER] };

const toRows = (groups: IllusionGroup[]): GroupRow[] =>
    groups.map((group) => ({
        heroes: group.heroes.map((hero) => ({ ...hero })),
    }));

const isComplete = (row: GroupRow): boolean =>
    row.heroes.length >= 2 &&
    row.heroes.every((hero) => !!hero.id && !!hero.disguise) &&
    new Set(row.heroes.map((hero) => hero.id)).size === row.heroes.length;

/** Draft of the illusion groups; a dialog opened without saved groups starts with one empty group. */
export function useIllusionGroups({ open, heroes, groups }: Params) {
    const [rows, setRows] = useState<GroupRow[]>(() =>
        toRows(groups).length || !open ? toRows(groups) : [EMPTY_GROUP]
    );

    const [wasOpen, setWasOpen] = useState(open);

    if (open !== wasOpen) {
        setWasOpen(open);

        if (open && rows.length === 0) setRows([EMPTY_GROUP]);
    }

    const updateHeroes = (
        groupIndex: number,
        update: (heroes: IllusionMember[]) => IllusionMember[]
    ) =>
        setRows((current) =>
            current.map((group, i) =>
                i === groupIndex
                    ? { ...group, heroes: update(group.heroes) }
                    : group
            )
        );

    return {
        rows,
        ready: rows.length > 0 && rows.every(isComplete),
        addGroup: () => setRows((current) => [...current, EMPTY_GROUP]),
        removeGroup: (groupIndex: number) =>
            setRows((current) => current.filter((_, i) => i !== groupIndex)),
        addMember: (groupIndex: number) =>
            updateHeroes(groupIndex, (members) => [...members, EMPTY_MEMBER]),
        removeMember: (groupIndex: number, memberIndex: number) =>
            updateHeroes(groupIndex, (members) =>
                members.filter((_, j) => j !== memberIndex)
            ),
        patchMember: (
            groupIndex: number,
            memberIndex: number,
            patch: Partial<IllusionMember>
        ) =>
            updateHeroes(groupIndex, (members) =>
                members.map((member, j) =>
                    j === memberIndex ? { ...member, ...patch } : member
                )
            ),
        /** a hero is picked once per group, but may be in several groups */
        heroOptions: (groupIndex: number, memberIndex: number) => {
            const selectedInGroup = new Set(
                rows[groupIndex]?.heroes.flatMap((hero, i) =>
                    i === memberIndex ? [] : [hero.id]
                ) ?? []
            );

            return heroes.map((hero) => ({
                value: hero.id,
                label: hero.name,
                disabled: selectedInGroup.has(hero.id),
            }));
        },
        toGroups: (): IllusionGroup[] =>
            rows.map((row) => ({
                heroes: row.heroes.map((hero) => ({
                    id: hero.id,
                    disguise: hero.disguise!,
                })),
            })),
    };
}

export type IllusionGroupsForm = ReturnType<typeof useIllusionGroups>;
