'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Search, X } from 'lucide-react';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { Button } from '@/components/ui/button';
import { useMediaQuery } from '@/lib/hooks/common';
import { useBookSearch } from '@/lib/hooks/rule-book';
import type { BookHit } from '@/lib/utils/rule-book/search';
import type { BookSectionView } from '@/types/rule-book';

/** As many as fit a phone without scrolling */
const SHOWN = 7;

/** A phone, upright or on its side: the field opens from an icon */
const ICON_ONLY = '(max-width: 640px), (max-height: 500px)';

export function BookSearch({
    sections,
    onPick,
}: {
    sections: BookSectionView[];
    onPick: (hit: BookHit) => void;
}) {
    const t = useTranslations('ruleBook.screen');

    const compact = useMediaQuery(ICON_ONLY);

    const { query, setQuery, hits } = useBookSearch(sections);

    const [open, setOpen] = useState(false);

    const focusField = useCallback(
        (el: HTMLElement | null) => el?.querySelector('input')?.focus(),
        []
    );

    const close = () => {
        setQuery('');
        setOpen(false);
    };

    const titleOf = (hit: BookHit) =>
        sections.find((s) => s.id === hit.section)?.title;

    if (compact && !open)
        return (
            <Button
                type="button"
                variant="ghost"
                className="rb-search-open"
                aria-label={t('search')}
                onClick={() => setOpen(true)}
            >
                <Search aria-hidden />
            </Button>
        );

    return (
        <search
            ref={compact ? focusField : undefined}
            className="rb-search"
            data-open={compact || undefined}
            onKeyDown={(e) => e.key === 'Escape' && close()}
        >
            <SearchInput
                value={query}
                onChange={setQuery}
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
                                    close();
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
            {compact && (
                <Button
                    type="button"
                    variant="ghost"
                    className="rb-search-open"
                    aria-label={t('close')}
                    onClick={close}
                >
                    <X aria-hidden />
                </Button>
            )}
        </search>
    );
}
