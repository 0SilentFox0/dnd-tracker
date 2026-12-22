import type { ComponentPropsWithoutRef, ElementType } from 'react';

import { cn } from '@/lib/utils';

const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;

function Corner({ at }: { at: (typeof CORNERS)[number] }) {
    return (
        <svg
            aria-hidden
            viewBox="0 0 40 40"
            className="world-ornate-corner"
            data-at={at}
        >
            <path
                d="M2 38V13Q2 2 13 2H38M7 33V15Q7 7 15 7H33"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
            />
            <path
                d="M14 14Q22 14 24 7M14 14Q14 22 7 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
            />
            <path d="M2 2h9L2 11z" fill="currentColor" />
            <circle cx="14" cy="14" r="2.4" fill="currentColor" />
        </svg>
    );
}

type OrnatePanelProps<T extends ElementType> = {
    as?: T;
} & Omit<ComponentPropsWithoutRef<T>, 'as'>;

export function OrnatePanel<T extends ElementType = 'div'>({
    as,
    className,
    children,
    ...rest
}: OrnatePanelProps<T>) {
    const Tag: ElementType = as ?? 'div';

    return (
        <Tag className={cn('world-ornate', className)} {...rest}>
            {CORNERS.map((at) => (
                <Corner key={at} at={at} />
            ))}
            {children}
        </Tag>
    );
}

export function OrnateDivider({ className }: { className?: string }) {
    return (
        <div aria-hidden className={cn('world-ornate-divider', className)}>
            <span />
            <i />
            <span />
        </div>
    );
}

export function OrnateSilhouette() {
    return (
        <svg
            aria-hidden
            viewBox="0 0 200 28"
            className="world-ornate-silhouette"
            preserveAspectRatio="xMidYMax meet"
        >
            <path
                d="M0 27L30 14L46 22L62 10L84 24L94 24V12H97V8L100 4L103 8V12H106V24L116 24L138 8L156 22L172 14L200 27Z"
                fill="currentColor"
            />
        </svg>
    );
}
