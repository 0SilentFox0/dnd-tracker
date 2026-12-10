import type { ReactNode } from 'react';
import Link from 'next/link';

import { cn } from '@/lib/utils';

export function HudTile({
    href,
    icon,
    title,
    subtitle,
    compact,
    badge,
    className,
}: {
    href: string;
    icon?: ReactNode;
    title: ReactNode;
    subtitle?: ReactNode;
    compact?: boolean;
    badge?: ReactNode;
    className?: string;
}) {
    return (
        <Link
            href={href}
            className={cn(
                `flex min-w-0 items-center gap-3 rounded-lg bg-hud-panel ${compact ? 'p-2' : 'p-3'} ds-interactive shadow-[inset_0_0_0_1px_var(--color-hud-edge)] hover:bg-hud-panel-2 hover:shadow-[inset_0_0_0_1px_var(--color-hud-muted)]`,
                className
            )}
        >
            {icon && (
                <span
                    className={`flex ${compact ? 'size-8' : 'size-10'} shrink-0 items-center justify-center rounded-lg bg-[radial-gradient(var(--color-hud-raised),var(--color-hud-page))] text-hud-ink shadow-[inset_0_0_0_2px_var(--color-hud-line)]`}
                >
                    {icon}
                </span>
            )}
            <span className="min-w-0">
                <span
                    className={`hud-sc block ${compact ? 'line-clamp-2 text-xs break-words hyphens-auto' : 'truncate text-base'} text-hud-ink`}
                >
                    {title}
                </span>
                {subtitle && !compact && (
                    <span className="block truncate text-xs text-hud-muted">
                        {subtitle}
                    </span>
                )}
            </span>
            {badge && <span className="ml-auto shrink-0">{badge}</span>}
        </Link>
    );
}
