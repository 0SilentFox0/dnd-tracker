'use client';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { HelpSearchArticle } from './HelpSearchArticle';
import { HelpSearchResults } from './HelpSearchResults';

import { HUD_SURFACE } from '@/components/hud/surface';
import { CommandOverlay } from '@/components/ui/command-overlay';
import { HudPortalClassProvider } from '@/components/ui/portal-class';
import { searchWindow, useHelpSearch } from '@/lib/hooks/help';
import { getHelpArticle } from '@/lib/onboarding/help';

const SHOWN_MAX = 3;

const TEXT_FIELD = 'input, textarea, select, [contenteditable]';

/**
 * A native `window` capture listener, because an unsaved-changes guard stops the click on `document`
 * and then asks its question in a dialog that this window would cover.
 */
function useCloseOnLinkClick() {
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const onClick = (e: MouseEvent) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

            const link = (e.target as Element).closest?.('a[href]');

            // after the dispatch, so that next/link still gets the click
            if (link && root.current?.contains(link))
                setTimeout(searchWindow.close);
        };

        window.addEventListener('click', onClick, true);

        return () => window.removeEventListener('click', onClick, true);
    }, []);

    return root;
}

function HelpSearchPanel() {
    const [query, setQuery] = useState('');

    const [active, setActive] = useState(0);

    const [slug, setSlug] = useState<string | null>(null);

    const [returned, setReturned] = useState(false);

    const { hits, docs, suggested, status, retry } = useHelpSearch(query, true);

    const root = useCloseOnLinkClick();

    const trimmed = query.trim();

    const found = trimmed
        ? hits.slice(0, SHOWN_MAX).flatMap((hit) => {
              const doc = docs.find((d) => d.slug === hit.slug);

              return doc ? [{ ...doc, snippet: hit.snippet }] : [];
          })
        : suggested.map((doc) => ({ ...doc, snippet: null }));

    const article = slug ? getHelpArticle(slug) : undefined;

    const back = () => {
        setSlug(null);
        setReturned(true);
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        // the page's own shortcuts must not fire from inside the window; Tab feeds the focus trap
        if (e.key !== 'Tab') e.stopPropagation();

        if (!article || e.key !== 'Backspace') return;

        // keys of a zoomed shot bubble here through its portal
        if (!e.currentTarget.contains(e.target as Node)) return;

        if ((e.target as Element).closest(TEXT_FIELD)) return;

        e.preventDefault();
        back();
    };

    return (
        <div
            ref={root}
            tabIndex={-1}
            onKeyDown={onKeyDown}
            className="flex min-h-0 flex-1 flex-col outline-none"
        >
            {article ? (
                <HelpSearchArticle article={article} onBack={back} />
            ) : (
                <HelpSearchResults
                    search={{
                        query,
                        set: (next) => {
                            setQuery(next);
                            setActive(0);
                        },
                    }}
                    list={{
                        items: found,
                        total: trimmed ? hits.length : 0,
                        status,
                        retry,
                    }}
                    cursor={{ active, set: setActive }}
                    onOpen={setSlug}
                    refocus={returned}
                />
            )}
        </div>
    );
}

export function HelpSearchDialog({ open }: { open: boolean }) {
    const t = useTranslations('common.helpSearch');

    return (
        <HudPortalClassProvider value={HUD_SURFACE}>
            <CommandOverlay
                open={open}
                onClose={searchWindow.close}
                title={t('title')}
                className={HUD_SURFACE}
            >
                <HelpSearchPanel />
            </CommandOverlay>
        </HudPortalClassProvider>
    );
}
