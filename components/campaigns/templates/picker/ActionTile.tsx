import type { ReactNode } from 'react';

import { SelectedMark, TileFrame } from './TileFrame';

import { HudButton } from '@/components/hud';

export function ActionTile({
    icon,
    title,
    description,
    selected,
    onSelect,
}: {
    icon: ReactNode;
    title: string;
    description: string;
    selected: boolean;
    onSelect: () => void;
}) {
    return (
        <TileFrame
            selected={selected}
            art={
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-hud-edge/40 to-hud-panel">
                    {icon}
                </div>
            }
        >
            <div className="flex flex-1 flex-col items-center justify-center gap-1.5 p-4 text-center">
                {selected && (
                    <div className="absolute top-3 right-3 z-10">
                        <SelectedMark />
                    </div>
                )}
                <HudButton
                    aria-pressed={selected}
                    onClick={onSelect}
                    className="after:absolute after:inset-0 after:content-['']"
                >
                    <h3 className="hud-sc text-lg leading-tight text-hud-ink">
                        {title}
                    </h3>
                </HudButton>
                <p className="line-clamp-3 text-xs text-hud-muted">
                    {description}
                </p>
            </div>
        </TileFrame>
    );
}
