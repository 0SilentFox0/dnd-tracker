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
import type { ScreenPart } from '@/lib/utils/common/hud-layout/screen-draft';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type {
    UiLayoutView,
    UiScreen,
    UiScreenLayout,
} from '@/types/battle/interface';

/** Writes one screen's layout over the version the edits started from */
export function useLayoutSave<Id extends string>(
    campaignId: string,
    screen: {
        key: UiScreen;
        write(part: ScreenPart<Id> | null): UiScreenLayout;
    },
    on: {
        saved(view: UiLayoutView, sent: ScreenPart<Id> | null): void;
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

    const write = useDocumentSave<ScreenPart<Id> | null, UiLayoutView>({
        send: (layout, expected) =>
            saveUiLayout(campaignId, {
                ...screen.write(layout),
                baseVersion: Number(expected),
            }),
        read: () => getUiLayout(campaignId),
        versionOf: (view) => String(view?.version ?? 0),
        holds: (view, sent) =>
            jsonEqual(view.layout?.[screen.key] ?? null, sent),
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

    /** false = not saved: refused, failed, or a save is already on its way */
    const run = async (layout: ScreenPart<Id> | null, base: number) => {
        let saved = false;

        await once(async () => {
            setPending(true);

            try {
                saved = await write(layout, String(base));
            } finally {
                setPending(false);
            }
        });

        return saved;
    };

    return { run, pending };
}
