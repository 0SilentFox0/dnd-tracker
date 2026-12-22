import type { RefObject } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { ChoiceRefsView } from './useChoiceRefs';

import { useNotify } from '@/lib/hooks/common';
import { pruneFormChoices } from '@/lib/utils/characters/choices/prune';
import type { CharacterFormData } from '@/types/characters';

interface QuizCreateLive {
    refs: RefObject<ChoiceRefsView | null>;
    openSpells: RefObject<number>;
    create: (data: CharacterFormData) => Promise<{ kitSkipped?: string[] }>;
}

export function useQuizCreate(campaignId: string, live: QuizCreateLive) {
    const router = useRouter();

    const t = useTranslations('choices');

    const notify = useNotify();

    return async (data: CharacterFormData) => {
        const refs = live.refs.current;

        const created = await live.create(
            refs?.ready ? pruneFormChoices(data, refs) : data
        );

        const open = live.openSpells.current;

        const notices = [
            ...(created.kitSkipped?.length
                ? [t('kit.skipped', { names: created.kitSkipped.join(', ') })]
                : []),
            ...(open > 0 ? [t('kit.openSpells', { count: open })] : []),
        ];

        if (notices.length > 0) await notify(notices.join('\n'));

        router.push(
            `/campaigns/${campaignId}/dm/characters?type=${data.basicInfo.type}`
        );
    };
}
