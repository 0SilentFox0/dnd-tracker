import type { ReactNode } from 'react';

import { CatalogBanner, type CatalogStat } from './CatalogBanner';

import { HudPage, HudPageHeader } from '@/components/hud/page';
import type { HUD_PAGE_WIDTH } from '@/components/hud/page/HudPage';

export interface CatalogShellProps {
    header: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode };
    banner?: { stats: CatalogStat[]; art?: ReactNode };
    toolbar?: ReactNode;
    hint?: ReactNode;
    rail?: { label: string; node: ReactNode };
    width?: keyof typeof HUD_PAGE_WIDTH;
    children: ReactNode;
}

export function CatalogShell({
    header,
    banner,
    toolbar,
    hint,
    rail,
    width = 'wide',
    children,
}: CatalogShellProps) {
    const body = <div className="min-w-0 space-y-3">{children}</div>;

    return (
        <HudPage width={width}>
            <HudPageHeader
                title={header.title}
                subtitle={header.subtitle}
                actions={header.actions}
            >
                {banner?.stats.length ? (
                    <CatalogBanner stats={banner.stats} art={banner.art} />
                ) : null}
                {toolbar}
            </HudPageHeader>
            {hint}
            {rail ? (
                <div className="gap-6 space-y-4 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:space-y-0">
                    <nav
                        aria-label={rail.label}
                        className="ds-panel rounded-xl p-2 lg:sticky lg:top-[calc(var(--shell-header-h)+16px)] lg:self-start"
                    >
                        {rail.node}
                    </nav>
                    {body}
                </div>
            ) : (
                body
            )}
        </HudPage>
    );
}
