'use client';

import { useTranslations } from 'next-intl';

import { QuizClassTiles } from './QuizClassTiles';

import { Input } from '@/components/ui/input';
import type { useCharacterForm } from '@/lib/hooks/characters';
import type { useClassMode } from '@/systems/d20/hooks/classes';
import { useClassEntriesField } from '@/systems/d20/hooks/hero';

type BasicInfo = ReturnType<typeof useCharacterForm>['basicInfo'];

export function QuizClassQuestion({
    basicInfo,
    classMode,
}: {
    basicInfo: BasicInfo;
    classMode: ReturnType<typeof useClassMode>;
}) {
    const t = useTranslations('characterQuiz');

    const setClasses = useClassEntriesField(basicInfo, classMode.byId);

    if (!classMode.enabled)
        return (
            <Input
                value={basicInfo.data.class}
                aria-label={t('q.class.title')}
                onChange={(e) => basicInfo.set('class', e.target.value)}
            />
        );

    return (
        <QuizClassTiles
            classes={classMode.classes}
            value={basicInfo.data.classes?.[0]?.classId}
            onPick={(classId) =>
                setClasses([{ classId, level: basicInfo.data.level || 1 }])
            }
        />
    );
}
