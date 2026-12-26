'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { uiLayoutKeys } from './keys';

import { getUiLayout, saveUiLayout } from '@/lib/api/battle-interface';
import { useNotify } from '@/lib/hooks/common/confirm/useNotify';
import { useDocumentSave } from '@/lib/hooks/common/save/useDocumentSave';
import { useSingleFlight } from '@/lib/hooks/common/useSingleFlight';
import { errorMessage } from '@/lib/utils/common/error-message';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { UiLayout, UiLayoutView } from '@/types/battle/interface';

type BattlePart = NonNullable<UiLayout['battle']> | null;

/** Writes the battle layout over the version the edits started from */
export function useLayoutSave(
    campaignId: string,
    on: {
        saved(view: UiLayoutView, sent: BattlePart): void;
        /** the user took the stored version over their own */
        dropped(): void;
    }
) {
    const t = useTranslations('battleInterface');

    const queryClient = useQueryClient();

    const notify = useNotify();

    const [pending, setPending] = useState(false);

    const accept = (view: UiLayoutView) =>
        queryClient.setQueryData(uiLayoutKeys.view(campaignId), view);

    const write = useDocumentSave<BattlePart, UiLayoutView>({
        send: (layout, expected) =>
            saveUiLayout(campaignId, {
                screen: 'battle',
                baseVersion: Number(expected),
                layout,
            }),
        read: () => getUiLayout(campaignId),
        versionOf: (view) => String(view?.version ?? 0),
        holds: (view, sent) =>
            jsonEqual(view.layout?.battle ?? null, sent),
        accept: (view, sent) => {
            accept(view);
            on.saved(view, sent);
        },
        question: () => ({
            title: t('conflict.title'),
            description: t('conflict.message'),
        }),
        theirs: (view) => {
            if (view) accept(view);

            on.dropped();
        },
        failed: (e) =>
            void notify(errorMessage(e, t('editor.saveFailed'))),
    });

    const once = useSingleFlight();

    const run = async (layout: BattlePart, base: number) => {
        await once(async () => {
            setPending(true);

            try {
                await write(layout, String(base));
            } finally {
                setPending(false);
            }
        });
    };

    return { run, pending };
}
