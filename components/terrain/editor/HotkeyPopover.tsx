'use client';

import { Keyboard } from 'lucide-react';

import { HudToolTile } from '@/components/hud';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';

export interface HotkeyEntry {
    keys: string;
    label: string;
}

interface HotkeyPopoverProps {
    title: string;
    open: boolean;
    onOpenChange(open: boolean): void;
    tools: HotkeyEntry[];
    core: HotkeyEntry[];
}

export function HotkeyPopover({ title, open, onOpenChange, tools, core }: HotkeyPopoverProps) {
    return (
        <Popover open={open} onOpenChange={onOpenChange}>
            <PopoverAnchor asChild>
                <span className="inline-flex">
                    <HudToolTile
                        variant="compact"
                        icon={Keyboard}
                        label={{ name: title, hotkey: '?' }}
                        state={{ active: open }}
                        onClick={() => onOpenChange(!open)}
                    />
                </span>
            </PopoverAnchor>
            <PopoverContent align="end" className="w-64 p-3">
                <h2 className="mb-2 text-sm font-semibold text-hud-ink">{title}</h2>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
                    {[...tools, ...core].map(({ keys, label }) => (
                        <div key={`${keys}:${label}`} className="contents">
                            <dt className="truncate text-hud-muted">{label}</dt>
                            <dd>
                                <kbd className="rounded-sm border border-hud-faint-deco px-1.5 text-xs text-hud-ink">
                                    {keys}
                                </kbd>
                            </dd>
                        </div>
                    ))}
                </dl>
            </PopoverContent>
        </Popover>
    );
}
