import { type RefObject, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { choiceIssuesOf } from '@/lib/hooks/characters/choice-issues';
import type { ChoiceRefsView } from './useChoiceRefs';

import { useNotify } from '@/lib/hooks/common';
import { pruneFormChoices } from '@/systems/d20/rules/choices/walk';
import type { CharacterFormData } from '@/types/characters';
import type { ChoiceIssue } from '@/types/choices';

interface QuizCreateLive {
    refs: RefObject<ChoiceRefsView | null>;
    openSpells: RefObject<number>;
    create: (data: CharacterFormData) => Promise<{ kitSkipped?: string[] }>;
}

export function useQuizCreate(campaignId: string, live: QuizCreateLive) {
    const router = useRouter();

    const t = useTranslations('choices');

    const notify = useNotify();

    const [issues, setIssues] = useState<ChoiceIssue[]>([]);

    const submit = async (data: CharacterFormData) => {
        const refs = live.refs.current;

        const { level } = data.basicInfo;

        setIssues([]);

        const created = await live
            .create(
                refs?.ready ? pruneFormChoices(data, refs, { level }) : data
            )
            .catch((error: unknown) => {
                setIssues(choiceIssuesOf(error));

                throw error;
            });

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

    return { submit, issues, clearIssues: () => setIssues([]) };
}
