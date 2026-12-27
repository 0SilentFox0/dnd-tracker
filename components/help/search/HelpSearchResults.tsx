'use client';

import { type KeyboardEvent, useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { ErrorState, LoadingState } from '@/components/common/states';
import { HudIconButton } from '@/components/hud';
import { Input } from '@/components/ui/input';
import { searchWindow } from '@/lib/hooks/help';
import { cn } from '@/lib/utils';
import type { HelpDoc, HelpHit } from '@/lib/utils/help';

export interface HelpSearchItem extends HelpDoc {
    snippet: HelpHit['snippet'];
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

    const tCommon = useTranslations('common.ui');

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
            <div className="flex items-center gap-2 border-b border-hud-rule p-3">
                <Input
                    ref={input}
                    role="combobox"
                    aria-label={t('placeholder')}
                    aria-autocomplete="list"
                    aria-controls={listId}
                    aria-expanded={items.length > 0}
                    aria-activedescendant={
                        items.length ? optionId(active) : undefined
                    }
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t('placeholder')}
                    value={search.query}
                    onChange={(e) => search.set(e.target.value)}
                    onKeyDown={onKeyDown}
                    className="h-10 flex-1"
                />
                <HudIconButton
                    size="md"
                    tone="muted"
                    aria-label={tCommon('close')}
                    onClick={searchWindow.close}
                    className="rounded-lg"
                >
                    <X className="size-4" aria-hidden />
                </HudIconButton>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {status === 'loading' && <LoadingState />}
                {status === 'error' && (
                    <ErrorState error={null} onRetry={retry} />
                )}
                {status === 'ready' && !query && items.length > 0 && (
                    <p className="hud-label mb-2">{t('suggested')}</p>
                )}
                <div
                    id={listId}
                    role="listbox"
                    aria-label={t('results')}
                    className="space-y-1"
                >
                    {items.map((item, index) => (
                        <div
                            key={item.slug}
                            id={optionId(index)}
                            role="option"
                            aria-selected={index === active}
                            onMouseMove={() => cursor.set(index)}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => onOpen(item.slug)}
                            className={cn(
                                'ds-interactive cursor-pointer rounded-lg border border-transparent px-3 py-2',
                                index === active &&
                                    'border-hud-accent bg-hud-panel-2'
                            )}
                        >
                            <div className="flex items-baseline justify-between gap-3">
                                <span className="text-base text-hud-ink">
                                    {item.title}
                                </span>
                                <span className="shrink-0 text-xs text-hud-faint">
                                    {t(`areas.${item.area}`)}
                                </span>
                            </div>
                            <p className="line-clamp-2 text-sm text-hud-muted">
                                {item.snippet ? (
                                    <>
                                        {item.snippet.before}
                                        <mark className="bg-transparent text-hud-accent-fg">
                                            {item.snippet.match}
                                        </mark>
                                        {item.snippet.after}
                                    </>
                                ) : (
                                    item.summary
                                )}
                            </p>
                        </div>
                    ))}
                </div>
                {status === 'ready' && query && !items.length && (
                    <div className="space-y-2 px-3 py-6 text-center text-sm text-hud-muted">
                        <p>{t('empty')}</p>
                        <Link
                            href="/help"
                            className="inline-block text-hud-accent-fg hover:underline"
                        >
                            {t('openBase')}
                        </Link>
                    </div>
                )}
                {total > items.length && (
                    <Link
                        href={`/help?q=${encodeURIComponent(query)}`}
                        className="mt-2 block rounded-lg px-3 py-2 text-sm text-hud-accent-fg hover:underline"
                    >
                        {t('showAll', { count: total })}
                    </Link>
                )}
            </div>
        </>
    );
}
