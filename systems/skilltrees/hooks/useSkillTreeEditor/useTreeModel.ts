import { useMemo } from 'react';

import type { RawTree } from '@/systems/skilltrees/rules/tree';
import * as edit from '@/systems/skilltrees/rules/tree';

interface Args {
    raw: RawTree | null;
    treeId: string | null;
    race: string | null;
    mainSkillIds: string[];
    skillIds: string[];
}

export function useTreeModel({ raw, treeId, race, mainSkillIds, skillIds }: Args) {
    const tree = useMemo(
        () =>
            raw && treeId
                ? edit.normalizeTree({
                      id: treeId,
                      race: race ?? '',
                      skills: raw,
                  })
                : null,
        [raw, treeId, race]
    );

    const errors = useMemo(
        () =>
            raw
                ? edit.validateTree(raw, {
                      mainSkillIds: new Set(mainSkillIds),
                      skillIds: new Set(skillIds),
                  })
                : [],
        [raw, mainSkillIds, skillIds]
    );

    return { tree, errors };
}
