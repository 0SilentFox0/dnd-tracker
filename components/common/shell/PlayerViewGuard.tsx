import type { ReactNode } from 'react';

import {
    PLAYER_VIEW_BOOTSTRAP,
    PLAYER_VIEW_GUARD_CSS,
    playerViewKey,
    type PlayerViewScope,
} from '@/lib/utils/common/browser/player-view';

/** Hides the prefetched DM scene in the server HTML when this window is in player view; usePlayerView clears it once the scene has read the flag. */
export function PlayerViewGuard({
    scope,
    children,
}: {
    scope: PlayerViewScope;
    children: ReactNode;
}) {
    return (
        <>
            <script
                data-key={playerViewKey(scope)}
                dangerouslySetInnerHTML={{ __html: PLAYER_VIEW_BOOTSTRAP }}
            />
            <style
                dangerouslySetInnerHTML={{ __html: PLAYER_VIEW_GUARD_CSS }}
            />
            <div data-pv-stage className="contents">
                {children}
            </div>
        </>
    );
}
