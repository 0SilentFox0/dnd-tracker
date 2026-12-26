import type { ReactNode } from 'react';

/** The dock with nothing to show but the YouTube player itself */
export function AudioDockHost({
    surfaced,
    youtube,
}: {
    surfaced: boolean;
    youtube: ReactNode;
}) {
    // only attributes change: moving the node would reload the iframe
    return (
        <div
            data-battle-audio={surfaced ? 'standby' : 'hidden'}
            className={
                surfaced
                    ? 'fixed right-4 bottom-[calc(var(--rail-bottom-h,0px)+1rem)] z-50 rounded-xl border border-hud-rule bg-hud-panel p-3 text-sm text-hud-bone shadow-2xl'
                    : 'sr-only'
            }
            aria-hidden={!surfaced || undefined}
            inert={!surfaced}
        >
            {youtube}
        </div>
    );
}
