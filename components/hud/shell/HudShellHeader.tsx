import { type ReactNode } from 'react';

export function HudShellHeader({
    home,
    breadcrumb,
    actions,
}: {
    /** the way back to the campaigns on a phone, where the breadcrumb is hidden */
    home: ReactNode;
    breadcrumb: ReactNode;
    actions: ReactNode;
}) {
    return (
        <header
            data-app-header
            className="game-shell-header hud-surface sticky top-0 z-50 border-b border-hud-rule bg-hud-page"
        >
            <div className="game-shell-inner mx-auto flex h-12 max-w-[1400px] items-center gap-2 px-2 sm:gap-3 sm:px-4">
                <div className="contents sm:hidden">{home}</div>
                <div className="hidden min-w-0 flex-1 sm:flex">
                    {breadcrumb}
                </div>
                <div className="game-shell-actions ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2 [&_a]:min-h-9 [&_a]:min-w-9 [&_button]:min-h-9 [&_button]:min-w-9">
                    {actions}
                </div>
            </div>
        </header>
    );
}
