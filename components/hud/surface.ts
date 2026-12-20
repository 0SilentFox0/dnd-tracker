export const HUD_SURFACE = 'hud-surface';
export const HUD_GLASS = 'hud-glass';
export const HUD_FRAME_PANEL = 'hud-frame-panel';
export const HUD_FRAME_LIT = 'hud-frame-lit';
export const HUD_FRAME_NEXT = 'hud-frame-next';
export const HUD_FRAME_DOCK = 'hud-frame-dock';
export const HUD_TILE = 'hud-tile';
export const HUD_TOP_TILE = `${HUD_FRAME_PANEL} pointer-events-auto flex items-center justify-center text-hud-text hover:text-hud-ink hover:brightness-125 focus-visible:ring-2 focus-visible:outline-none`;
export const HUD_BRONZE_TILE =
    'hud-tile border border-[var(--hud-act-bronze-2)] bg-gradient-to-b from-[var(--hud-tile-top,var(--hud-act-bronze-3))] to-hud-field hover:border-[var(--hud-act-bronze-4)]';
