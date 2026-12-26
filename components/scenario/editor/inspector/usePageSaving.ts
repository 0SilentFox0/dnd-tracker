'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { InspectorDraft } from './EditorInspector';

import { useConfirm } from '@/lib/hooks/common';
import { type PageForm, useScenarioPageActions } from '@/lib/hooks/scenario';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { ScenarioPage } from '@/types/campaign/scenario';

/** Saving and deleting the page behind the properties form. */
export function usePageSaving(
    campaignId: string,
    page: ScenarioPage,
    draft: InspectorDraft,
    form: PageForm
) {
    const t = useTranslations('scenario.props');

    const tActions = useTranslations('common.actions');

    const actions = useScenarioPageActions(campaignId);

    const router = useRouter();

    const confirm = useConfirm();

    const { values } = form;

    const titleMissing = !values.title.trim();

    const save = async () => {
        // a status change can bump the page version: an unsaved draft would then conflict
        if (titleMissing || !(await draft.flush())) return;

        const completesScene =
            page.kind === 'scene' &&
            values.status === 'played' &&
            page.status !== 'played';

        try {
            await draft.hold(completesScene, () =>
                actions.updateMeta(page.id, {
                    title: values.title.trim(),
                    subtitle: values.subtitle.trim() || null,
                    status: values.status,
                    ...(page.kind === 'scene' && {
                        arc: values.arc.trim() || null,
                    }),
                    ...(page.kind === 'hero' && {
                        characterId: values.characterId || null,
                    }),
                })
            );

            const next = form.legend.items.filter((i) => i.label.trim());

            if (!jsonEqual(next, draft.content.legend))
                draft.setContent((c) => ({ ...c, legend: next }));
        } catch {
            // the mutation already shows the error toast
        }
    };

    const remove = async () => {
        if (
            !(await confirm({
                title: t('deleteTitle', { title: page.title }),
                description: t('deleteDescription'),
                confirmLabel: tActions('delete'),
            }))
        )
            return;

        try {
            await actions.remove(page.id);
            router.push(`/campaigns/${campaignId}/dm/scenario`);
        } catch {
            // the mutation already shows the error toast
        }
    };

    return { save, remove, titleMissing, isPending: actions.isPending };
}
