import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';

import type { useSaveSkillTree } from '../useSaveSkillTree';
import type { useSkillTrees } from '../useSkillTrees';
import type { useTreeDraft } from './useTreeDraft';

import { ApiError } from '@/lib/api/client';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { useConflictChoice, useManualSave, useNotify } from '@/lib/hooks/common';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { type RawTree, readTreeJson } from '@/systems/skilltrees/rules/tree';
import { treeVersion } from '@/systems/skilltrees/rules/tree-version';

interface Sent {
    treeId: string;
    raw: RawTree;
    base: string;
}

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

    const choose = useConflictChoice();

    const writes = useManualSave({});

    const base = useRef('');

    const open = useRef(true);

    useEffect(() => {
        open.current = true;

        return () => {
            open.current = false;
        };
    }, []);

    const storedOf = async (race: string) =>
        (await trees.refetch({ throwOnError: true })).data?.find((row) => row.race === race);

    const write = (race: string, { treeId, raw }: Sent) =>
        writes.save<{ id: string; skills: unknown }>({
            send: () => saveTree.mutateAsync({ treeId, race, skills: raw, expected: base.current }),
            landed: async () => {
                const row = await storedOf(race);

                const mine = row && { ...raw, id: row.id, race };

                return row && jsonEqual(readTreeJson(row.skills), readTreeJson(mine)) ? row : null;
            },
            accept: (row) => {
                base.current = treeVersion(row.skills);
                settle(race, raw, row);

                return {};
            },
        });

    const fail = (error: unknown) => void notify((error as Error).message);

    const resolveConflict = async (race: string, sent: Sent, error: unknown): Promise<void> => {
        const row = await storedOf(race);

        if (!open.current) return fail(error);

        const choice = await choose({
            title: t('title'),
            description: t('body'),
            confirmLabel: t('mine'),
            cancelLabel: t('theirs'),
        });

        if (choice === 'theirs') discard();

        if (choice !== 'mine') return;

        base.current = treeVersion(row?.skills ?? null);
        writes.rebase({});
        await write(race, { ...sent, treeId: row?.id ?? sent.treeId });
    };

    return async (race: string, sent: Sent) => {
        base.current = sent.base;

        try {
            await write(race, sent);
        } catch (error) {
            if (error instanceof ApiError && error.errorKey === API_ERRORS.SKILL_TREE_CONFLICT)
                await resolveConflict(race, sent, error).catch(fail);
            else fail(error);
        }
    };
}
