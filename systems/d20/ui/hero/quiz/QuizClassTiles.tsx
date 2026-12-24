'use client';

import { useTranslations } from 'next-intl';

import { TileQuestion } from '@/components/quiz/TileQuestion';

// one desktop row, the last cell is "More"
const TILES_IN_ROW = 6;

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
