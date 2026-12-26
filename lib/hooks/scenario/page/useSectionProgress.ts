'use client';

import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { patchScenarioSection } from '@/lib/api/scenario';
import { useCrudMutation } from '@/lib/hooks/common';
import { scenarioKeys } from '@/lib/hooks/scenario/keys';
import type {
    ScenarioPage,
    ScenarioSectionPatch,
} from '@/types/campaign/scenario';

export function useSectionProgress(campaignId: string, pageId: string) {
    const queryClient = useQueryClient();

    const t = useTranslations('scenario');

    const key = scenarioKeys.page(campaignId, pageId);

    const mutation = useCrudMutation({
        mutationFn: ({
            sectionId,
            patch,
        }: {
            sectionId: string;
            patch: ScenarioSectionPatch;
        }) => patchScenarioSection(campaignId, pageId, sectionId, patch),
        errorText: t('sectionUpdateFailed'),
        onSuccess: ({ version, section }) => {
            void queryClient.invalidateQueries({
                queryKey: scenarioKeys.list(campaignId),
            });

            const held = queryClient.getQueryData<ScenarioPage>(key);

            // another writer came between: a newer version over old content would let the next save undo it
            if (held && version !== held.version + 1)
                return void queryClient.invalidateQueries({ queryKey: key });

            queryClient.setQueryData<ScenarioPage>(key, (old) => {
                if (!old) return old;

                const sections = old.content.sections.map((s) =>
                    s.id === section.id ? section : s
                );

                // mirrors the server rule: a scene with every section played becomes played
                const completes =
                    old.kind === 'scene' && sections.every((s) => s.played);

                return {
                    ...old,
                    version,
                    ...(completes && { status: 'played' as const }),
                    content: { ...old.content, sections },
                };
            });
        },
        onError: () => void queryClient.invalidateQueries({ queryKey: key }),
    });

    return {
        setPlayed: (sectionId: string, played: boolean) =>
            mutation
                .mutateAsync({ sectionId, patch: { played } })
                .then(() => undefined),
        setRevealed: (sectionId: string, revealed: boolean) =>
            mutation
                .mutateAsync({ sectionId, patch: { revealed } })
                .then(() => undefined),
        isPending: mutation.isPending,
    };
}
