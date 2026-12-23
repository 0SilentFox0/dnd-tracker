'use client';

import { useTranslations } from 'next-intl';

import { QuizClassTiles, QuizRaceTiles } from './QuizIdentityTiles';

import {
    SubraceField,
    subraceOptions,
} from '@/components/characters/basic/SubraceField';
import { Input } from '@/components/ui/input';
import { type useCharacterForm, useClassEntriesField } from '@/lib/hooks/characters';
import type { useClassMode } from '@/lib/hooks/classes';
import type { useRaces } from '@/lib/hooks/races';

type BasicInfo = ReturnType<typeof useCharacterForm>['basicInfo'];

export function QuizRaceQuestion({
    races,
    basicInfo,
}: {
    races: NonNullable<ReturnType<typeof useRaces>['data']>;
    basicInfo: BasicInfo;
}) {
    const t = useTranslations('characterQuiz');

    const race = races.find((r) => r.name === basicInfo.data.race);

    return (
        <>
            <QuizRaceTiles
                races={races}
                value={basicInfo.data.race}
                onPick={(name) => {
                    basicInfo.set('race', name);
                    basicInfo.set('subrace', '');
                }}
                empty={t('missing.race')}
            />
            {subraceOptions(race).length > 0 && (
                <SubraceField
                    race={race}
                    value={basicInfo.data.subrace || ''}
                    onChange={(v) => basicInfo.set('subrace', v)}
                />
            )}
        </>
    );
}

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
