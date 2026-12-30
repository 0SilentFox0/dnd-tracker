'use client';

import { type KeyboardEvent, useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Search, X } from 'lucide-react';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { Button } from '@/components/ui/button';
import { useMediaQuery } from '@/lib/hooks/common';
import { useBookSearch } from '@/lib/hooks/rule-book';
import type { BookHit } from '@/lib/utils/rule-book/search';
import type { BookSectionView } from '@/types/rule-book';

/** As many as fit the window without scrolling */
const SHOWN = { low: 3, middle: 4, high: 6 };

const LOW = '(max-height: 500px)';

const MIDDLE = '(max-height: 720px)';

/** A phone, upright or on its side: the field opens from an icon */
const ICON_ONLY = '(max-width: 640px), (max-height: 500px)';

function Hits({
    hits,
    shown,
    sections,
    onPick,
}: {
    hits: BookHit[];
    shown: number;
    sections: BookSectionView[];
    onPick: (hit: BookHit) => void;
}) {
    const t = useTranslations('ruleBook.screen');

    const titleOf = (hit: BookHit) =>
        sections.find((s) => s.id === hit.section)?.title;

    return (
        <ul className="rb-hits">
            {hits.length === 0 && (
                <li className="rb-hits-note">{t('nothing')}</li>
            )}
            {hits.slice(0, shown).map((hit) => (
                <li key={`${hit.section}-${hit.block}`}>
                    <Button
                        type="button"
                        variant="ghost"
                        className="rb-hit"
                        onClick={() => onPick(hit)}
                    >
                        <span className="rb-hit-head">
                            <span>{hit.title}</span>
                            <small>
                                {titleOf(hit)}
                                {hit.count > 1 && ` · ${hit.count}×`}
                            </small>
                        </span>
                        {hit.snippet && (
                            <span className="rb-hit-snippet">
                                {hit.snippet.before}
                                <mark>{hit.snippet.match}</mark>
                                {hit.snippet.after}
                            </span>
                        )}
                    </Button>
                </li>
            ))}
            {hits.length > shown && (
                <li className="rb-hits-note">
                    {t('more', { count: hits.length - shown })}
                </li>
            )}
        </ul>
    );
}

export function BookSearch({
    sections,
    onPick,
}: {
    sections: BookSectionView[];
    onPick: (hit: BookHit, word: string) => void;
}) {
    const t = useTranslations('ruleBook.screen');

    const compact = useMediaQuery(ICON_ONLY);

    const low = useMediaQuery(LOW);

    const middle = useMediaQuery(MIDDLE);

    const shown = SHOWN[low ? 'low' : middle ? 'middle' : 'high'];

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

    const pick = (hit: BookHit) => {
        onPick(hit, query.trim());
        close();
    };

    const keys = (e: KeyboardEvent) => {
        if (e.key === 'Escape') close();

        // Enter on a focused row or button is its own click
        if (
            e.key === 'Enter' &&
            e.target instanceof HTMLInputElement &&
            hits[0]
        ) {
            e.preventDefault();
            pick(hits[0]);
        }
    };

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
            onKeyDown={keys}
        >
            <SearchInput
                value={query}
                onChange={setQuery}
                label={t('search')}
                placeholder={t('search')}
            />
            {query.trim().length > 1 && (
                <Hits
                    hits={hits}
                    shown={shown}
                    sections={sections}
                    onPick={pick}
                />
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
