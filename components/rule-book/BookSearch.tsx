'use client';

import { useTranslations } from 'next-intl';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { Button } from '@/components/ui/button';
import type { BookHit } from '@/lib/utils/rule-book/search';
import type { BookSectionView } from '@/types/rule-book';

/** As many as fit a phone without scrolling */
const SHOWN = 7;

export function BookSearch({
    query,
    onQuery,
    hits,
    sections,
    onPick,
}: {
    query: string;
    onQuery: (query: string) => void;
    hits: BookHit[];
    sections: BookSectionView[];
    onPick: (hit: BookHit) => void;
}) {
    const t = useTranslations('ruleBook.screen');

    const titleOf = (hit: BookHit) =>
        sections.find((s) => s.id === hit.section)?.title;

    return (
        <search
            className="rb-search"
            onKeyDown={(e) => e.key === 'Escape' && onQuery('')}
        >
            <SearchInput
                value={query}
                onChange={onQuery}
                label={t('search')}
                placeholder={t('search')}
            />
            {query.trim().length > 1 && (
                <ul className="rb-hits">
                    {hits.length === 0 && (
                        <li className="rb-hits-note">{t('nothing')}</li>
                    )}
                    {hits.slice(0, SHOWN).map((hit) => (
                        <li key={`${hit.section}-${hit.block}`}>
                            <Button
                                type="button"
                                variant="ghost"
                                className="rb-hit"
                                onClick={() => {
                                    onPick(hit);
                                    onQuery('');
                                }}
                            >
                                <span>{hit.title}</span>
                                <small>{titleOf(hit)}</small>
                            </Button>
                        </li>
                    ))}
                    {hits.length > SHOWN && (
                        <li className="rb-hits-note">
                            {t('more', { count: hits.length - SHOWN })}
                        </li>
                    )}
                </ul>
            )}
        </search>
    );
}
