export type PlayerViewScope =
    | { kind: 'battle'; id: string }
    | { kind: 'show'; id: string };

export const PLAYER_VIEW_PENDING_ATTR = 'data-pv-pending';

export const playerViewKey = (scope: PlayerViewScope) =>
    scope.kind === 'show'
        ? `player-view:show:${scope.id}`
        : `player-view:${scope.id}`;

/**
 * Runs before first paint: marks <html> when this window's player-view flag is on, so CSS can hide the DM scene until hydration.
 * The key comes from `data-key` of the script tag: the CSP allows this script by its hash, so the text must not vary.
 */
export const PLAYER_VIEW_BOOTSTRAP = `try{if(sessionStorage.getItem(document.currentScript.dataset.key)==="on")document.documentElement.setAttribute("${PLAYER_VIEW_PENDING_ATTR}","1")}catch(e){}`;

export const PLAYER_VIEW_GUARD_CSS = `html[${PLAYER_VIEW_PENDING_ATTR}] [data-pv-stage]{visibility:hidden}`;
