'use client';

import { useTranslations } from 'next-intl';

import {
    SubraceField,
    subraceOptions,
} from '@/components/characters/basic/SubraceField';
import { TileQuestion } from '@/components/quiz/TileQuestion';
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
            <TileQuestion
                tiles={races.map((r) => ({
                    id: r.name,
                    label: r.name,
                    image: r.icon ?? undefined,
                }))}
                value={basicInfo.data.race || null}
                onPick={(name) => {
                    basicInfo.set('race', name);
                    basicInfo.set('subrace', '');
                }}
                labels={{
                    group: t('q.race.title'),
                    empty: t('missing.race'),
                    more: t('more'),
                }}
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
        <TileQuestion
            tiles={classMode.classes.map((c) => ({
                id: c.id,
                label: c.name,
                icon: c.icon ?? undefined,
            }))}
            value={basicInfo.data.classes?.[0]?.classId ?? null}
            onPick={(classId) =>
                setClasses([{ classId, level: basicInfo.data.level || 1 }])
            }
            labels={{
                group: t('q.class.title'),
                empty: t('missing.class'),
                more: t('more'),
            }}
        />
    );
}
