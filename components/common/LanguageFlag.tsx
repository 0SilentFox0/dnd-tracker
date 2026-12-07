import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

// Flags use fixed national colours, not theme tokens.
const FLAGS: Record<string, ReactNode> = {
    en: (
        <>
            <rect width="60" height="40" fill="#1f3a86" />
            <path d="M0 0L60 40M60 0L0 40" stroke="#fff" strokeWidth="7" />
            <path d="M0 0L60 40M60 0L0 40" stroke="#c8202f" strokeWidth="3" />
            <path d="M30 0V40M0 20H60" stroke="#fff" strokeWidth="12" />
            <path d="M30 0V40M0 20H60" stroke="#c8202f" strokeWidth="7" />
        </>
    ),
    uk: (
        <>
            <rect width="60" height="20" fill="#2a63c9" />
            <rect y="20" width="60" height="20" fill="#f2c200" />
        </>
    ),
};

export function LanguageFlag({
    code,
    className,
}: {
    code: string;
    className?: string;
}) {
    const flag = FLAGS[code];

    if (!flag)
        return (
            <span className={cn('text-xs uppercase', className)}>{code}</span>
        );

    return (
        <svg
            viewBox="0 0 60 40"
            aria-hidden
            className={cn('block h-full w-full', className)}
        >
            {flag}
        </svg>
    );
}
