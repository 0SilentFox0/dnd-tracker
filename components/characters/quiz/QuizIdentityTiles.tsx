'use client';

import { useTranslations } from 'next-intl';

import { NameQuestion } from '@/components/quiz/NameQuestion';
import { TileQuestion } from '@/components/quiz/TileQuestion';

const NAME_MAX = 100;

// one desktop row, the last cell is "More"
const TILES_IN_ROW = 6;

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
                or: t('or'),
                hint: t('q.name.placeholder'),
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
            pageSize={TILES_IN_ROW}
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
                image: c.icon ?? undefined,
            }))}
            value={value ?? null}
            // picking a class resets its choices, a click on the same one must not
            onPick={(id) => id !== value && onPick(id)}
            pageSize={TILES_IN_ROW}
            labels={{
                group: t('q.class.title'),
                empty: t('missing.class'),
                more: t('more'),
            }}
        />
    );
}
