'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';

import './book.css';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';

export interface BookBookmark {
    id: string;
    label: string;
    icon: LucideIcon;
}

export function BookBookmarks({
    items,
    active,
    onOpen,
    label,
}: {
    items: BookBookmark[];
    active: string;
    onOpen: (id: string) => void;
    label: string;
}) {
    const navRef = useRef<HTMLElement | null>(null);

    const fullRef = useRef<HTMLDivElement | null>(null);

    const [compact, setCompact] = useState(false);

    useLayoutEffect(() => {
        const nav = navRef.current;

        const full = fullRef.current;

        if (!nav || !full) return;

        const sync = () =>
            setCompact(full.offsetWidth > nav.clientWidth + 0.5);

        sync();

        const observer = new ResizeObserver(sync);

        observer.observe(nav);
        observer.observe(full);

        return () => observer.disconnect();
    }, [items]);

    return (
        <TooltipProvider>
            <nav
                ref={navRef}
                aria-label={label}
                className="book-marks"
                data-compact={compact || undefined}
            >
                <ul>
                    {items.map(({ id, label: name, icon: Icon }) => {
                        const current = id === active;

                        const named = current || !compact;

                        const mark = (
                            <Button
                                type="button"
                                variant="ghost"
                                className="book-mark"
                                aria-current={current ? 'true' : undefined}
                                aria-label={named ? undefined : name}
                                onClick={() => onOpen(id)}
                            >
                                <Icon aria-hidden />
                                {named && <span>{name}</span>}
                            </Button>
                        );

                        return (
                            <li key={id} data-active={current || undefined}>
                                {named ? (
                                    mark
                                ) : (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            {mark}
                                        </TooltipTrigger>
                                        <TooltipContent>{name}</TooltipContent>
                                    </Tooltip>
                                )}
                            </li>
                        );
                    })}
                </ul>
                {/* all the names at once: tells whether they fit */}
                <div className="book-marks-probe" aria-hidden inert>
                    <div ref={fullRef}>
                        {items.map(({ id, label: name, icon: Icon }) => (
                            <span key={id} className="book-mark">
                                <Icon aria-hidden />
                                <span>{name}</span>
                            </span>
                        ))}
                    </div>
                </div>
            </nav>
        </TooltipProvider>
    );
}
