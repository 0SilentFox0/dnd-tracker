import { useTranslations } from 'next-intl';

import type { useSaveSkillTree } from '../useSaveSkillTree';
import type { useSkillTrees } from '../useSkillTrees';
import type { useTreeDraft } from './useTreeDraft';

import { ApiError } from '@/lib/api/systems-kit';
import { useDocumentSave, useNotify } from '@/lib/hooks/common';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { type RawTree, readTreeJson } from '@/systems/skilltrees/rules/tree';
import {
    TREE_CONFLICT_KEY,
    treeVersion,
} from '@/systems/skilltrees/rules/tree-version';

interface Sent {
    race: string;
    treeId: string;
    raw: RawTree;
}

type Row = { id: string; skills: unknown };

export function useSkillTreeSave({
    saveTree,
    trees,
    settle,
    discard,
}: {
    saveTree: ReturnType<typeof useSaveSkillTree>;
    trees: ReturnType<typeof useSkillTrees>;
    settle: ReturnType<typeof useTreeDraft>['settle'];
    discard(): void;
}) {
    const t = useTranslations('skillTree.editor.conflict');

    const notify = useNotify();

    const write = useDocumentSave<Sent, Row>({
        send: ({ race, treeId, raw }, expected) =>
            saveTree.mutateAsync({ treeId, race, skills: raw, expected }),
        read: async ({ race }) =>
            (await trees.refetch({ throwOnError: true })).data?.find(
                (row) => row.race === race
            ) ?? null,
        versionOf: (row) => treeVersion(row?.skills ?? null),
        holds: (row, { race, raw }) =>
            jsonEqual(
                readTreeJson(row.skills),
                readTreeJson({ ...raw, id: row.id, race })
            ),
        accept: (row, { race, raw }) => settle(race, raw, row),
        refused: (error) =>
            error instanceof ApiError && error.errorKey === TREE_CONFLICT_KEY,
        question: () => ({ title: t('title'), description: t('body') }),
        theirs: () => discard(),
        mine: (row, sent) => ({ ...sent, treeId: row?.id ?? sent.treeId }),
        failed: (error) => void notify((error as Error).message),
    });

    return (
        race: string,
        { treeId, raw, base }: Omit<Sent, 'race'> & { base: string }
    ) => write({ race, treeId, raw }, base);
}
