'use client';

import { useSaveSkillTree } from './useSaveSkillTree';
import { useSkillTreeTransferData } from './useSkillTreeTransferData';

import { useConfirm, useNotify } from '@/lib/hooks/common';
import { translateIssue } from '@/lib/i18n/translate-issue';
import { useTranslator } from '@/lib/i18n/use-translator';
import { downloadText } from '@/lib/utils/common/download-text';
import type { RawTree } from '@/systems/skilltrees/rules/tree';
import {
    exportSkillTrees,
    isTreeImportFailure,
    planSkillTreeImport,
    readSkillTreeFiles,
    type SkillTreeFile,
    type TreeImportFailure,
    type TreeImportPlan,
} from '@/systems/skilltrees/rules/tree-transfer';

export function useSkillTreeTransfer(campaignId: string) {
    const data = useSkillTreeTransferData(campaignId);

    const save = useSaveSkillTree(campaignId);

    const t = useTranslator();

    const notify = useNotify();

    const confirm = useConfirm();

    function exportAll() {
        if (!data) return;

        downloadText(
            'skill-trees.json',
            JSON.stringify(exportSkillTrees(data.trees, data), null, 2),
            'application/json'
        );
    }

    async function importFile(file: File) {
        if (!data) return;

        let files: SkillTreeFile[];

        try {
            files = readSkillTreeFiles(await file.text());
        } catch (e) {
            await notify(
                e instanceof Error
                    ? translateIssue(t, { message: e.message })
                    : t('skillTree.transfer.readFailed')
            );

            return;
        }

        const saved: string[] = [];

        const failed: string[] = [];

        const plans: Array<TreeImportPlan | TreeImportFailure> = files.map(
            (tree) => planSkillTreeImport(tree, data)
        );

        const overwritten = plans
            .filter(
                (p): p is TreeImportPlan =>
                    !isTreeImportFailure(p) && p.treeId !== 'new'
            )
            .map((p) => p.race);

        if (overwritten.length > 0) {
            const ok = await confirm({
                title: t('skillTree.transfer.overwrite.title'),
                description: t('skillTree.transfer.overwrite.description', {
                    list: overwritten.join(', '),
                }),
                confirmLabel: t('skillTree.transfer.overwrite.confirm'),
                destructive: true,
            });

            if (!ok) return;
        }

        for (const plan of plans) {
            if (isTreeImportFailure(plan)) {
                failed.push(`${plan.race}: ${translateIssue(t, plan.error)}`);
                continue;
            }

            failed.push(
                ...(plan.warnings ?? []).map(
                    (w) => `${plan.race}: ${translateIssue(t, w)}`
                )
            );

            try {
                await save.mutateAsync({
                    treeId: plan.treeId,
                    race: plan.race,
                    skills: plan.skills as unknown as RawTree,
                });
                saved.push(plan.race);
            } catch (e) {
                failed.push(
                    `${plan.race}: ${e instanceof Error ? e.message : t('skillTree.transfer.saveFailed')}`
                );
            }
        }

        await notify(
            [
                saved.length > 0
                    ? t('skillTree.transfer.saved', { list: saved.join(', ') })
                    : t('skillTree.transfer.noneSaved'),
                ...failed,
            ].join('; ')
        );
    }

    return {
        ready: !!data,
        busy: save.isPending,
        actions: { exportAll, importFile },
    };
}
