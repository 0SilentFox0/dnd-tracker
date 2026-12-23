import { HUD_FRAME_PANEL } from '@/components/hud';
import { cn } from '@/lib/utils';

export const STRIP = cn(
    HUD_FRAME_PANEL,
    'flex h-11 min-w-0 items-center gap-0.5 px-1 [--hud-cell:36px] max-sm:[--hud-cell:40px]'
);

export const TILE = 'hud-tool-cell text-hud-ink';
