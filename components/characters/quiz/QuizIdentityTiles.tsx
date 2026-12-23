'use client';

import { useTranslations } from 'next-intl';

import { NameQuestion } from '@/components/quiz/NameQuestion';
import { TileQuestion } from '@/components/quiz/TileQuestion';

const NAME_MAX = 100;

interface QuizNameFieldProps {
    value: string;
    onChange(v: string): void;
    onGenerate(): void;
    invalid: boolean;
}

export function QuizNameField(props: QuizNameFieldProps) {
    const t = useTranslations('characterQuiz');

    return (
        <NameQuestion
            {...props}
            maxLength={NAME_MAX}
            labels={{
                placeholder: t('q.name.title'),
                generate: t('generateName'),
            }}
        />
    );
}

interface QuizRaceTilesProps {
    races: readonly { name: string; icon?: string | null }[];
    value: string | undefined;
    onPick(name: string): void;
    empty: string;
}

export function QuizRaceTiles({
    races,
    value,
    onPick,
    empty,
}: QuizRaceTilesProps) {
    const t = useTranslations('characterQuiz');

    return (
        <TileQuestion
            tiles={races.map((r) => ({
                id: r.name,
                label: r.name,
                image: r.icon ?? undefined,
            }))}
            value={value || null}
            onPick={onPick}
            labels={{ group: t('q.race.title'), empty, more: t('more') }}
        />
    );
}

interface QuizClassTilesProps {
    classes: readonly { id: string; name: string; icon?: string | null }[];
    value: string | undefined;
    onPick(classId: string): void;
}

export function QuizClassTiles({
    classes,
    value,
    onPick,
}: QuizClassTilesProps) {
    const t = useTranslations('characterQuiz');

    return (
        <TileQuestion
            tiles={classes.map((c) => ({
                id: c.id,
                label: c.name,
                icon: c.icon ?? undefined,
            }))}
            value={value ?? null}
            onPick={onPick}
            labels={{
                group: t('q.class.title'),
                empty: t('missing.class'),
                more: t('more'),
            }}
        />
    );
}
