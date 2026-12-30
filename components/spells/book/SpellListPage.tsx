'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';

import { SchoolHeading } from './SchoolHeading';
import { SpellRow } from './SpellRow';

import { FitPage } from '@/components/common/book/FitPage';
import { useElementSize } from '@/lib/hooks/common';
import type { useSchoolFilter } from '@/lib/hooks/spells';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type {
    SpellBookRow,
    SpellListMetrics,
} from '@/lib/utils/spells/book-pages';
import type { BookSpell } from '@/types/content/spells';

export function SpellListPage({
    level,
    filter,
    rows,
    metrics,
    pick,
    schoolName,
    onRoom,
}: {
    level: number;
    filter: ReturnType<typeof useSchoolFilter>;
    rows: SpellBookRow[];
    metrics: SpellListMetrics;
    pick: {
        pickedId: string | null;
        onPick: (spell: BookSpell) => void;
        formulaOf?: (spell: BookSpell) => string;
        badgeOf?: (spell: BookSpell) => string | undefined;
    };
    /** The open school, where its ribbon has no name */
    schoolName?: string;
    /** The room for the rows, kept by the book while this page is away */
    onRoom: (room: { height: number; width: number }) => void;
}) {
    const t = useTranslations('spells.book');

    const tg = useTranslator('gameTerms');

    // the layout size: the bounding box is shrunk while the dialog zooms in
    const { ref, size } = useElementSize<HTMLDivElement>({ contentBox: true });

    useEffect(() => {
        if (size.height > 0) onRoom(size);
    }, [size, onRoom]);

    return (
        <div className="sb-list spell-book">
            <div className="sb-head">
                <div className="sb-list-title spell-book-muted text-base italic">
                    {t('title')}
                </div>
                <div className="sb-level-title hud-sc flex flex-wrap items-baseline gap-x-2 text-2xl leading-8 font-bold">
                    <span>{tg(`spellLevels.${level}`)}</span>
                    {schoolName && (
                        <span className="min-w-0 truncate text-lg">
                            {schoolName}
                        </span>
                    )}
                </div>
            </div>
            <div className="spell-book-rule my-1 h-px shrink-0" />
            <div ref={ref} className="min-h-0 flex-1">
                {rows.length === 0 ? (
                    <p className="spell-book-muted py-6 text-center italic">
                        {filter.isAll ? t('emptyLevel') : t('emptyLevelSchool')}
                    </p>
                ) : (
                    <FitPage>
                        <div
                            className="grid gap-x-4"
                            style={{
                                gridTemplateColumns: `repeat(${metrics.columns}, minmax(0, 1fr))`,
                            }}
                        >
                        {rows.map((row) =>
                            row.kind === 'school' ? (
                                <div
                                    key={`school:${row.group.name}`}
                                    className="col-span-full flex items-end pb-1"
                                    style={{ height: metrics.heading }}
                                >
                                    <div className="w-full">
                                        <SchoolHeading school={row.group} />
                                    </div>
                                </div>
                            ) : (
                                <SpellRow
                                    key={row.spell.id}
                                    spell={row.spell}
                                    school={row.group}
                                    height={metrics.row}
                                    picked={pick.pickedId === row.spell.id}
                                    extras={{
                                        formula: pick.formulaOf?.(row.spell),
                                        badge: pick.badgeOf?.(row.spell),
                                    }}
                                    onPick={pick.onPick}
                                />
                            )
                        )}
                        </div>
                    </FitPage>
                )}
            </div>
        </div>
    );
}
