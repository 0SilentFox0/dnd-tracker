'use client';

import { useTranslations } from 'next-intl';

import type { SectionEditOps } from './rows/ScenarioEditorRow';

import { useToasts } from '@/lib/hooks/common';
import {
    type AutoMentionIndex,
    autoTagContent,
} from '@/lib/utils/scenario/mentions/auto-mentions';
import type { ScenarioContent } from '@/types/campaign/scenario';

/** Turns known names on the page into mentions and says how many. */
export function useAutoTag(
    draft: {
        content: ScenarioContent;
        setContent: SectionEditOps['setContent'];
    },
    index: AutoMentionIndex | null
) {
    const t = useTranslations('scenario.editor');

    const { toasts, push, dismiss } = useToasts();

    const run = () => {
        if (!index) return;

        const { content, count } = autoTagContent(draft.content, index);

        if (count) draft.setContent(() => content);

        push({
            id: `auto-tag-${Date.now()}`,
            text: count ? t('autoTagDone', { count }) : t('autoTagNone'),
        });
    };

    return { run, toasts, dismiss };
}
