'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';

import { SchoolHeading } from './SchoolHeading';
import { SchoolTabs } from './SchoolTabs';
import { SpellRow } from './SpellRow';

import { FitPage } from '@/components/common/book/FitPage';
import { useElementSize } from '@/lib/hooks/common';
import type { useSchoolFilter } from '@/lib/hooks/spells';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SpellBookRow } from '@/lib/utils/spells/book-pages';
import type { BookSpell } from '@/types/content/spells';

export function SpellListPage({
    level,
    filter,
    rows,
    wide,
    pick,
    onSchool,
    onHeight,
}: {
    level: number;
    filter: ReturnType<typeof useSchoolFilter>;
    rows: SpellBookRow[];
    wide: boolean;
    pick: {
        pickedId: string | null;
        onPick: (spell: BookSpell) => void;
        formulaOf?: (spell: BookSpell) => string;
        badgeOf?: (spell: BookSpell) => string | undefined;
    };
    onSchool: (name: string) => void;
    /** The room for the rows, kept by the book while this page is away */
    onHeight: (height: number) => void;
}) {
    const t = useTranslations('spells.book');

    const tg = useTranslator('gameTerms');

    const { ref, size } = useElementSize<HTMLDivElement>();

    useEffect(() => {
        if (size.height > 0) onHeight(size.height);
    }, [size.height, onHeight]);

    return (
        <div className="sb-list spell-book">
            {filter.schools.length > 1 && (
                <SchoolTabs
                    schools={filter.schools}
                    active={filter.school}
                    countOf={filter.countOf}
                    onPick={onSchool}
                />
            )}
            <div className="sb-list-title spell-book-muted text-base italic">
                {t('title')}
            </div>
            <div className="hud-sc text-2xl leading-8 font-bold">
                {tg(`spellLevels.${level}`)}
            </div>
            <div className="spell-book-rule my-1 h-px shrink-0" />
            <div ref={ref} className="min-h-0 flex-1">
                {rows.length === 0 ? (
                    <p className="spell-book-muted py-6 text-center italic">
                        {filter.isAll ? t('emptyLevel') : t('emptyLevelSchool')}
                    </p>
                ) : (
                    <FitPage>
                        {rows.map((row) =>
                            row.kind === 'school' ? (
                                <div
                                    key={`school:${row.group.name}`}
                                    className="flex h-10 items-end pb-1"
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
                                    wide={wide}
                                    picked={pick.pickedId === row.spell.id}
                                    extras={{
                                        formula: pick.formulaOf?.(row.spell),
                                        badge: pick.badgeOf?.(row.spell),
                                    }}
                                    onPick={pick.onPick}
                                />
                            )
                        )}
                    </FitPage>
                )}
            </div>
        </div>
    );
}
