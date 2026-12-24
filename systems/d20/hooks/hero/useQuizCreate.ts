import { type RefObject, useState } from 'react';
import { useTranslations } from 'next-intl';

import type { ChoiceRefsView } from './useChoiceRefs';

import type { SendHero } from '@/lib/hooks/characters';
import { choiceIssuesOf } from '@/lib/hooks/characters/choice-issues';
import { useNotify } from '@/lib/hooks/common';
import { pruneFormChoices } from '@/systems/d20/rules/choices/walk';
import type { CharacterFormData } from '@/types/characters';
import type { ChoiceIssue } from '@/types/choices';

/** What the picks of the form say at the moment of the request */
export interface QuizCreateLive {
    refs: ChoiceRefsView | null;
    openSpells: number;
}

export function useQuizCreate(live: RefObject<QuizCreateLive>) {
    const t = useTranslations('choices');

    const notify = useNotify();

    const [issues, setIssues] = useState<ChoiceIssue[]>([]);

    const create = async (data: CharacterFormData, send: SendHero) => {
        const { refs } = live.current;

        const { level } = data.basicInfo;

        setIssues([]);

        const created = await send(
            refs?.ready ? pruneFormChoices(data, refs, { level }) : data
        ).catch((error: unknown) => {
            setIssues(choiceIssuesOf(error));

            throw error;
        });

        const { openSpells } = live.current;

        const notices = [
            ...(created.kitSkipped?.length
                ? [t('kit.skipped', { names: created.kitSkipped.join(', ') })]
                : []),
            ...(openSpells > 0
                ? [t('kit.openSpells', { count: openSpells })]
                : []),
        ];

        if (notices.length > 0) await notify(notices.join('\n'));
    };

    return { create, issues, clearIssues: () => setIssues([]) };
}
