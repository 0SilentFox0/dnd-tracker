'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { buildEditorView } from './helpers';
import { useBranchActions } from './useBranchActions';
import { useTreeDraft } from './useTreeDraft';
import { useTreeModel } from './useTreeModel';

import { useConfirm, useNotify } from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import { useMainSkills, useSkills } from '@/lib/hooks/skills';
import * as edit from '@/systems/skilltrees/rules/tree';
import { useSaveSkillTree } from '@/systems/skilltrees/hooks/useSaveSkillTree';
import { useSkillTrees } from '@/systems/skilltrees/hooks/useSkillTrees';

export function useSkillTreeEditor(campaignId: string) {
    const t = useTranslations('skillTree');

    const notify = useNotify();

    const confirm = useConfirm();

    const racesQuery = useRaces(campaignId);

    const { data: races = [], isPending: racesPending } = racesQuery;

    const { data: mainSkills = [] } = useMainSkills(campaignId);

    const { data: skills = [] } = useSkills(campaignId);

    const trees = useSkillTrees(campaignId);

    const saveTree = useSaveSkillTree(campaignId);

    const d = useTreeDraft({
        races,
        mainSkills,
        trees: trees.data,
        treesLoaded: trees.isSuccess,
    });

    const { activeRace, current, dirty } = d;

    const raw = current?.raw ?? null;

    const treeId = current?.treeId ?? null;

    const mainSkillIds = useMemo(() => mainSkills.map((m) => m.id), [mainSkills]);

    const skillIds = useMemo(() => skills.map((x) => x.id), [skills]);

    const { tree, errors } = useTreeModel({
        raw,
        treeId,
        race: activeRace,
        mainSkillIds,
        skillIds,
    });

    const branchActions = useBranchActions({
        campaignId,
        skills,
        mainSkills,
        update: d.update,
    });

    const save = async () => {
        if (!current || !activeRace || errors.length > 0) return;

        try {
            const saved = await saveTree.mutateAsync({
                treeId: current.treeId,
                race: activeRace,
                skills: current.raw,
            });

            d.replace({
                key: `${activeRace}:${saved.id}`,
                treeId: saved.id,
                raw: edit.readTreeJson(saved.skills),
            });
        } catch (error) {
            await notify((error as Error).message);
        }
    };

    const setRaceSafely = async (next: string) => {
        if (next === activeRace) return;

        if (
            dirty &&
            !(await confirm({
                title: t('editor.switchRace.title'),
                description: t('editor.switchRace.description'),
                confirmLabel: t('editor.switchRace.confirm'),
                destructive: true,
            }))
        )
            return;

        d.selectRace(next);
    };

    return {
        state: {
            races: races.map((r) => ({ id: r.id, name: r.name })),
            race: activeRace,
            isLoading: racesPending || trees.isPending,
            loadError: racesQuery.isError
                ? racesQuery.error
                : trees.isError
                  ? trees.error
                  : null,
            retryLoad: () =>
                void Promise.all([
                    racesQuery.isError && racesQuery.refetch(),
                    trees.isError && trees.refetch(),
                ]),
            dirty,
            isSaving: saveTree.isPending,
        },
        view: buildEditorView({ raw, tree, errors, skills, mainSkills }),
        actions: {
            ...branchActions,
            save,
            cancel: d.reset,
            setRace: setRaceSafely,
        },
    };
}
