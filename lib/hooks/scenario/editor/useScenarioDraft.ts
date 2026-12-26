'use client';

import { useCallback, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { hashKey, useQueryClient } from '@tanstack/react-query';

import { getScenarioPage, saveScenarioContent } from '@/lib/api/scenario';
import { SCENARIO_AUTOSAVE_MS } from '@/lib/constants/campaign/scenario';
import { registerAssistantBeforeApply } from '@/lib/hooks/ai/assistant/useAssistantEffects';
import { useDraftMachine, useOptionalNotify } from '@/lib/hooks/common';
import { scenarioKeys } from '@/lib/hooks/scenario/keys';
import { locationPageKeys } from '@/lib/hooks/world';
import type { ScenarioContent, ScenarioPage } from '@/types/campaign/scenario';

export type {
    DraftError,
    DraftState,
} from '@/lib/hooks/common/save/draft-machine';

type Values = { content: ScenarioContent };

const draftOf = ({ content, version }: ScenarioPage) => ({
    values: { content },
    version,
});

export function useScenarioDraft(campaignId: string, page: ScenarioPage) {
    const queryClient = useQueryClient();

    const notify = useOptionalNotify();

    const t = useTranslations('scenario.draft');

    const pageKey = scenarioKeys.page(campaignId, page.id);

    const { machine, values, state, error } = useDraftMachine<
        Values,
        { version: number }
    >(draftOf(page), {
        io: {
            write: ({ values: { content }, expectedVersion }) =>
                saveScenarioContent(campaignId, page.id, {
                    expectedVersion,
                    content,
                }),
            versionOf: ({ version }) => version,
            onSaved: ({ version }, { content }) => {
                void queryClient.invalidateQueries({
                    queryKey: locationPageKeys.all(campaignId),
                    refetchType: 'none',
                });
                queryClient.setQueryData<ScenarioPage>(
                    pageKey,
                    (old) => old && { ...old, content, version }
                );
            },
            read: async () => {
                const fresh = await getScenarioPage(campaignId, page.id);

                queryClient.setQueryData(pageKey, fresh);

                return draftOf(fresh);
            },
            remote: () => {
                const cached = queryClient.getQueryData<ScenarioPage>(pageKey);

                return cached ? draftOf(cached) : null;
            },
            onRejectedVersion: () => notify(t('conflict')),
        },
        autosaveMs: SCENARIO_AUTOSAVE_MS,
        text: { notSaved: t('notSaved'), reloadFailed: t('reloadFailed') },
    });

    const setContent = useCallback(
        (fn: (c: ScenarioContent) => ScenarioContent) =>
            machine.edit({ content: fn(machine.store.get().values.content) }),
        [machine]
    );

    // a meta save that marks the scene played bumps the version: autosave waits and takes it over
    const hold = useCallback(
        <T extends { version: number }>(
            completesScene: boolean,
            task: () => Promise<T>
        ): Promise<T> =>
            machine.hold(async (before) => {
                const played = new Set(
                    before.values.content.sections.map((s) => s.id)
                );

                const result = await task();

                // any other step means someone else wrote too: left to the conflict check
                if (completesScene && result.version === before.version + 1)
                    machine.rebase(result.version, ({ content }) => ({
                        content: {
                            ...content,
                            sections: content.sections.map((s) =>
                                played.has(s.id) ? { ...s, played: true } : s
                            ),
                        },
                    }));

                return result;
            }),
        [machine]
    );

    const localKept = t('localKept');

    const retainLocal = useCallback(
        () => machine.note(localKept),
        [machine, localKept]
    );

    const { flush, sync } = machine;

    useEffect(
        () =>
            registerAssistantBeforeApply(
                { campaignId, domain: 'scenario', id: page.id },
                flush
            ),
        [campaignId, page.id, flush]
    );
    useEffect(() => {
        sync();

        const pageHash = hashKey(scenarioKeys.page(campaignId, page.id));

        return queryClient.getQueryCache().subscribe((event) => {
            if (event.query.queryHash === pageHash) sync();
        });
    }, [campaignId, page.id, queryClient, sync]);

    return {
        content: values.content,
        setContent,
        state,
        error,
        flush,
        abandon: machine.abandon,
        hold,
        reload: machine.reload,
        retainLocal,
        hasUnsavedChanges: machine.hasUnsaved,
    };
}
