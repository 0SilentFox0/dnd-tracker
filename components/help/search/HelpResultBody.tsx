import type { ReactNode } from 'react';

import type { HelpHit } from '@/lib/utils/help';

export function HelpResultBody({
    item,
    aside,
}: {
    item: { title: string; summary: string; snippet?: HelpHit['snippet'] };
    aside?: ReactNode;
}) {
    const { title, summary, snippet } = item;

    return (
        <>
            <div className="flex items-baseline justify-between gap-3">
                <span className="text-base text-hud-ink">{title}</span>
                {aside && (
                    <span className="shrink-0 text-xs text-hud-faint empty:hidden">
                        {aside}
                    </span>
                )}
            </div>
            <p className="line-clamp-2 text-sm text-hud-muted">
                {snippet ? (
                    <>
                        {snippet.before}
                        <mark className="bg-transparent text-hud-accent-fg">
                            {snippet.match}
                        </mark>
                        {snippet.after}
                    </>
                ) : (
                    summary
                )}
            </p>
        </>
    );
}
