import type { PaletteIcon } from '@/components/hud/icons/battle/palette';

interface ToolPanelHeaderProps {
    icon: PaletteIcon;
    name: string;
    hotkey: string;
    hint?: string;
}

export function ToolPanelHeader({ icon: Icon, name, hotkey, hint }: ToolPanelHeaderProps) {
    return (
        <div className="flex flex-col gap-1 border-b border-hud-faint-deco pb-3">
            <div className="flex items-center gap-2">
                <Icon aria-hidden className="size-5 shrink-0 text-hud-accent-fg" />
                <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-hud-ink">{name}</h2>
                <kbd className="rounded-sm border border-hud-faint-deco px-1.5 text-xs text-hud-muted">{hotkey}</kbd>
            </div>
            {hint && <p className="text-sm text-hud-muted">{hint}</p>}
        </div>
    );
}
