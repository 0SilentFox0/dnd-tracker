'use client';

import {
    type KeyboardEvent,
    type Ref,
    useEffect,
    useId,
    useRef,
} from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { HelpResultBody } from './HelpResultBody';
import { HelpSearchClose } from './HelpSearchClose';

import { ErrorState, LoadingState } from '@/components/common/states';
import { HelpRowMeta } from '@/components/help/HelpRowMeta';
import { Input } from '@/components/ui/input';
import { useHelpHref } from '@/lib/hooks/help';
import { cn } from '@/lib/utils';
import type { HelpDoc, HelpHit } from '@/lib/utils/help';

export interface HelpSearchItem extends HelpDoc {
    snippet: HelpHit['snippet'];
}

function SearchField({
    ref,
    search,
    listbox,
    onKeyDown,
}: {
    ref: Ref<HTMLInputElement>;
    search: { query: string; set: (query: string) => void };
    listbox: { id: string; expanded: boolean; activeId?: string };
    onKeyDown: (e: KeyboardEvent) => void;
}) {
    const t = useTranslations('common.helpSearch');

    return (
        <div className="flex items-center gap-2 border-b border-hud-rule p-3">
            <Input
                ref={ref}
                role="combobox"
                aria-label={t('placeholder')}
                aria-autocomplete="list"
                aria-controls={listbox.id}
                aria-expanded={listbox.expanded}
                aria-activedescendant={listbox.activeId}
                autoComplete="off"
                spellCheck={false}
                placeholder={t('placeholder')}
                value={search.query}
                onChange={(e) => search.set(e.target.value)}
                onKeyDown={onKeyDown}
                className="h-10 flex-1"
            />
            <HelpSearchClose />
        </div>
    );
}

function ResultList({
    id,
    items,
    cursor,
    optionId,
    onOpen,
}: {
    id: string;
    items: HelpSearchItem[];
    cursor: { active: number; set: (index: number) => void };
    optionId: (index: number) => string;
    onOpen: (slug: string) => void;
}) {
    const t = useTranslations('common.helpSearch');

    return (
        <div
            id={id}
            role="listbox"
            aria-label={t('results')}
            className="space-y-1"
        >
            {items.map((item, index) => (
                <div
                    key={item.slug}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === cursor.active}
                    onMouseMove={() => cursor.set(index)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onOpen(item.slug)}
                    className={cn(
                        'ds-interactive cursor-pointer rounded-lg border border-transparent px-3 py-2',
                        index === cursor.active &&
                            'border-hud-accent bg-hud-panel-2'
                    )}
                >
                    <HelpResultBody
                        item={item}
                        aside={
                            <HelpRowMeta
                                area={item.area}
                                audience={item.audience}
                            />
                        }
                    />
                </div>
            ))}
        </div>
    );
}

export function HelpSearchResults({
    search,
    list: { items, total, status, retry },
    cursor,
    onOpen,
    refocus,
}: {
    search: { query: string; set: (query: string) => void };
    list: {
        items: HelpSearchItem[];
        total: number;
        status: 'loading' | 'error' | 'ready';
        retry: () => void;
    };
    cursor: { active: number; set: (index: number) => void };
    onOpen: (slug: string) => void;
    /** Only on a return from an article: on opening the dialog focuses the field itself */
    refocus: boolean;
}) {
    const t = useTranslations('common.helpSearch');

    const id = useId();

    const input = useRef<HTMLInputElement>(null);

    const shouldRefocus = useRef(refocus);

    useEffect(() => {
        if (shouldRefocus.current) input.current?.focus();
    }, []);

    const listId = `${id}-list`;

    const optionId = (index: number) => `${id}-${index}`;

    const active = Math.min(cursor.active, items.length - 1);

    const query = search.query.trim();

    const baseHref = useHelpHref();

    const allHref = useHelpHref(undefined, query);

    const onKeyDown = (e: KeyboardEvent) => {
        if (!items.length || e.nativeEvent.isComposing) return;

        if (e.key === 'Enter') {
            e.preventDefault();
            onOpen(items[active].slug);

            return;
        }

        const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;

        if (!step) return;

        e.preventDefault();
        cursor.set((active + step + items.length) % items.length);
    };

    return (
        <>
            <SearchField
                ref={input}
                search={search}
                listbox={{
                    id: listId,
                    expanded: items.length > 0,
                    activeId: items.length ? optionId(active) : undefined,
                }}
                onKeyDown={onKeyDown}
            />
            <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {status === 'loading' && <LoadingState />}
                {status === 'error' && (
                    <ErrorState error={null} onRetry={retry} />
                )}
                {status === 'ready' && !query && items.length > 0 && (
                    <p className="hud-label mb-2">{t('suggested')}</p>
                )}
                <ResultList
                    id={listId}
                    items={items}
                    cursor={{ active, set: cursor.set }}
                    optionId={optionId}
                    onOpen={onOpen}
                />
                {status === 'ready' && query && !items.length && (
                    <div className="space-y-2 px-3 py-6 text-center text-sm text-hud-muted">
                        <p>{t('empty')}</p>
                        <Link
                            href={baseHref}
                            className="inline-block text-hud-accent-fg hover:underline"
                        >
                            {t('openBase')}
                        </Link>
                    </div>
                )}
                {total > items.length && (
                    <Link
                        href={allHref}
                        className="mt-2 block rounded-lg px-3 py-2 text-sm text-hud-accent-fg hover:underline"
                    >
                        {t('showAll', { count: total })}
                    </Link>
                )}
            </div>
        </>
    );
}
