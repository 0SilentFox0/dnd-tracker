'use client';

import type { Dispatch, SetStateAction } from 'react';
import { useTranslations } from 'next-intl';

import { CharacterChoicesTab } from '@/components/choices/character/CharacterChoicesTab';
import { QuizPager } from '@/components/quiz/QuizPager';

type ChoicesTabProps = Parameters<typeof CharacterChoicesTab>[0];

interface QuizChoicesQuestionProps {
    campaignId: string;
    form: ChoicesTabProps['form'];
    classesEnabled: boolean;
    paging: {
        page: number;
        pages: number;
        onPage: (page: number) => void;
        onPages: Dispatch<SetStateAction<number>>;
    };
}

export function QuizChoicesQuestion({
    campaignId,
    form,
    classesEnabled,
    paging: { page, pages, onPage, onPages },
}: QuizChoicesQuestionProps) {
    const t = useTranslations('characterQuiz');

    return (
        <div className="quiz-paged">
            <QuizPager
                page={page}
                pages={pages}
                onPage={onPage}
                labels={{
                    prev: t('back'),
                    next: t('continue'),
                    progress: t('screenProgress', {
                        current: page + 1,
                        total: pages,
                    }),
                }}
            />
            <div className="quiz-paged-body">
                <CharacterChoicesTab
                    campaignId={campaignId}
                    form={form}
                    classesEnabled={classesEnabled}
                    creation
                    canCreateBackground
                    paged={{ page, onPages }}
                />
            </div>
        </div>
    );
}
