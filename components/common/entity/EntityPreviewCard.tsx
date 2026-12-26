import type { ReactNode } from 'react';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { OrnateCorners } from '@/components/common/entity/OrnateCorners';
import { cn } from '@/lib/utils';

interface EntityPreviewCardProps {
    portrait: { src: string | null; fallback?: ReactNode };
    heading: {
        title: ReactNode;
        name: string;
        eyebrow?: ReactNode;
        badge?: ReactNode;
    };
    footer?: ReactNode;
    children?: ReactNode;
    className?: string;
}

export function EntityPreviewCard({
    portrait,
    heading,
    footer,
    children,
    className,
}: EntityPreviewCardProps) {
    const { title, name, eyebrow, badge } = heading;

    return (
        <article className={cn(ORNATE_CARD_CLASS, 'space-y-4 p-5', className)}>
            <OrnateCorners />
            <header className="relative flex items-center gap-4">
                <EntityIcon
                    src={portrait.src}
                    name={name}
                    size={160}
                    fallback={portrait.fallback}
                    className="size-20 shrink-0 rounded-lg border border-hud-accent/40"
                />
                <div className="min-w-0 space-y-1">
                    {eyebrow && (
                        <p className="truncate text-sm text-hud-muted">{eyebrow}</p>
                    )}
                    <h3 className="hud-sc text-xl leading-tight break-words text-hud-ink">
                        {title}
                    </h3>
                    {badge}
                </div>
            </header>
            {children}
            {footer && (
                <footer className="border-t border-hud-rule pt-3 text-center text-sm text-hud-muted">
                    {footer}
                </footer>
            )}
        </article>
    );
}
