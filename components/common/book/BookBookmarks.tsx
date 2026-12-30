'use client';

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import './book.css';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface BookBookmark {
    id: string;
    label: string;
    /** Stands before the name, and alone without it */
    mark?: ReactNode;
    count?: ReactNode;
    /** A small sign in this colour */
    color?: string;
    ariaLabel?: string;
}

/**
 * Which ribbons carry their name: `fit` all of them when there is room, else the open one;
 * `active` the open one when there is room; `all` and `none` as said.
 */
export type BookmarkNames = 'fit' | 'active' | 'all' | 'none';

function Face({ item, named }: { item: BookBookmark; named: boolean }) {
    const { mark, color, label, count } = item;

    return (
        <>
            {color && (
                <i
                    aria-hidden
                    className="book-mark-dot"
                    style={{ backgroundColor: color }}
                />
            )}
            {mark}
            {named && <span className="book-mark-name">{label}</span>}
            {count !== undefined && (
                <span className="book-mark-count">{count}</span>
            )}
        </>
    );
}

export function BookBookmarks({
    items,
    active,
    onOpen,
    label,
    side = 'top',
    names = 'fit',
    className,
}: {
    items: BookBookmark[];
    active: string;
    onOpen: (id: string) => void;
    label: string;
    /** The edge of the book the ribbons stick out of */
    side?: 'top' | 'left';
    names?: BookmarkNames;
    className?: string;
}) {
    const navRef = useRef<HTMLElement | null>(null);

    const fullRef = useRef<HTMLDivElement | null>(null);

    const [tight, setTight] = useState(false);

    const probed = names === 'fit' || names === 'active';

    useLayoutEffect(() => {
        const nav = navRef.current;

        const full = fullRef.current;

        if (!nav || !full) return;

        const sync = () => setTight(full.offsetWidth > nav.clientWidth + 0.5);

        sync();

        const observer = new ResizeObserver(sync);

        observer.observe(nav);
        observer.observe(full);

        return () => observer.disconnect();
    }, [probed]);

    const isNamed = (current: boolean) => {
        if (names === 'all') return true;

        if (names === 'none') return false;

        if (names === 'active') return current && !tight;

        return current || !tight;
    };

    return (
        <TooltipProvider>
            <nav
                ref={navRef}
                aria-label={label}
                className={cn('book-marks', className)}
                data-side={side}
                data-compact={(probed && tight) || undefined}
            >
                <ul>
                    {items.map((item) => {
                        const current = item.id === active;

                        const named = isNamed(current);

                        // the side ribbons may cut a long name short
                        const hinted = !named || side === 'left';

                        const mark = (
                            <Button
                                type="button"
                                variant="ghost"
                                className="book-mark"
                                aria-current={current ? 'true' : undefined}
                                aria-label={
                                    item.ariaLabel ??
                                    (named ? undefined : item.label)
                                }
                                onClick={() => onOpen(item.id)}
                            >
                                <Face item={item} named={named} />
                            </Button>
                        );

                        return (
                            <li key={item.id} data-active={current || undefined}>
                                {hinted ? (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            {mark}
                                        </TooltipTrigger>
                                        <TooltipContent
                                            side={
                                                side === 'left'
                                                    ? 'right'
                                                    : 'top'
                                            }
                                        >
                                            {item.ariaLabel ?? item.label}
                                        </TooltipContent>
                                    </Tooltip>
                                ) : (
                                    mark
                                )}
                            </li>
                        );
                    })}
                </ul>
                {/* the names at once: tells whether they fit */}
                {probed && (
                    <div className="book-marks-probe" aria-hidden inert>
                        <div ref={fullRef}>
                            {items.map((item) => (
                                <span key={item.id} className="book-mark">
                                    <Face
                                        item={item}
                                        named={
                                            names === 'fit' ||
                                            item.id === active
                                        }
                                    />
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </nav>
        </TooltipProvider>
    );
}
