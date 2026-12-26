import { useMemo, useState } from 'react';

import { isDraftDirty, startingBranches } from './helpers';

import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import * as treeEdit from '@/systems/skilltrees/rules/progression';
import type { RawTree } from '@/systems/skilltrees/rules/tree';
import * as edit from '@/systems/skilltrees/rules/tree';
import { treeVersion } from '@/systems/skilltrees/rules/tree-version';
import type { Race } from '@/types/content/races';

interface Draft {
    key: string;
    treeId: string;
    raw: RawTree;
    /** `treeVersion` of the stored tree the edits are made over. */
    base: string;
    /** The stored tree as text; null when there was none. */
    baseline: string | null;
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

        const stored = serverRow ? edit.readTreeJson(serverRow.skills) : null;

        return {
            key: activeRace,
            treeId: serverRow?.id ?? 'new',
            raw: stored ?? treeEdit.emptyTree(activeRace, starting),
            base: treeVersion(serverRow?.skills ?? null),
            baseline: stored && stableStringify(stored),
        };
    }, [seedKey, activeRace, serverRow, races, mainSkills]);

    // edits live in a draft of their race: a tree that appears or changes elsewhere must not drop them
    const current =
        draft && seedKey && draft.key === activeRace ? draft : seeded;

    const dirty =
        !!current &&
        isDraftDirty({
            raw: current.raw,
            draftActive: current === draft,
            baseline: current.baseline,
        });

    return {
        activeRace,
        current,
        dirty,
        update: (fn: (raw: RawTree) => RawTree) => {
            if (current) setDraft({ ...current, raw: fn(current.raw) });
        },
        /** The stored row after a save of `sent`; what was edited during the save stays, unsaved. */
        settle: (
            race: string,
            sent: RawTree,
            row: { id: string; skills: unknown }
        ) => {
            const stored = edit.readTreeJson(row.skills);

            setDraft((now) => {
                if (now && now.key !== race) return now;

                return {
                    key: race,
                    treeId: row.id,
                    raw: now && now.raw !== sent ? now.raw : stored,
                    base: treeVersion(row.skills),
                    baseline: stableStringify(stored),
                };
            });
        },
        reset: () => setDraft(null),
        selectRace: (next: string) => {
            setRace(next);
            setDraft(null);
        },
    };
}
