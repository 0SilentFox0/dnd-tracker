import { useMemo, useState } from 'react';

import { isDraftDirty, startingBranches } from './helpers';

import * as treeEdit from '@/systems/skilltrees/rules/progression';
import type { RawTree } from '@/systems/skilltrees/rules/tree';
import * as edit from '@/systems/skilltrees/rules/tree';
import type { Race } from '@/types/races';

interface Draft {
    key: string;
    treeId: string;
    raw: RawTree;
}

interface Args {
    races: Race[];
    mainSkills: Parameters<typeof startingBranches>[1];
    trees: { id: string; race: string; skills: unknown }[] | undefined;
    treesLoaded: boolean;
}

export function useTreeDraft({ races, mainSkills, trees, treesLoaded }: Args) {
    const [race, setRace] = useState<string | null>(null);

    const [draft, setDraft] = useState<Draft | null>(null);

    const activeRace = race ?? races[0]?.name ?? null;

    const serverRow = trees?.find((t) => t.race === activeRace) ?? null;

    const seedKey =
        activeRace && treesLoaded
            ? `${activeRace}:${serverRow?.id ?? 'new'}`
            : null;

    const seeded = useMemo(() => {
        if (!seedKey || !activeRace) return null;

        const starting = startingBranches(
            races.find((r) => r.name === activeRace)?.availableSkills as
                | string[]
                | undefined,
            mainSkills
        );

        return {
            key: seedKey,
            treeId: serverRow?.id ?? 'new',
            raw: serverRow
                ? edit.readTreeJson(serverRow.skills)
                : treeEdit.emptyTree(activeRace, starting),
        };
    }, [seedKey, activeRace, serverRow, races, mainSkills]);

    // edits live in a draft keyed by race + tree id; a refetch only updates untouched ones
    const current = draft && draft.key === seedKey ? draft : seeded;

    const baseline = useMemo(
        () =>
            seedKey && serverRow
                ? JSON.stringify(edit.readTreeJson(serverRow.skills))
                : null,
        [seedKey, serverRow]
    );

    const dirty =
        !!current &&
        isDraftDirty({
            raw: current.raw,
            draftActive: draft?.key === seedKey,
            baseline,
        });

    return {
        activeRace,
        current,
        dirty,
        update: (fn: (raw: RawTree) => RawTree) => {
            if (current) setDraft({ ...current, raw: fn(current.raw) });
        },
        replace: setDraft,
        reset: () => setDraft(null),
        selectRace: (next: string) => {
            setRace(next);
            setDraft(null);
        },
    };
}
