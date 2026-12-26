'use client';

import { useState } from 'react';

import { Breakdown } from './Breakdown';

import { HudButton } from '@/components/hud';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import type { SheetLine } from '@/types/characters/sheet';

export function CombatRow({
    label,
    value,
    lines,
    hint,
    note,
}: {
    label: string;
    value: string;
    lines?: SheetLine[];
    hint?: string;
    /** A small second line under the row */
    note?: string;
}) {
    const [open, setOpen] = useState(false);

    const expandable = !!lines && lines.length > 1;

    return (
        <div className="border-b border-hud-rule text-base last:border-b-0">
            <HudButton
                type="button"
                disabled={!expandable}
                aria-expanded={expandable ? open : undefined}
                onClick={() => setOpen((v) => !v)}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-1 py-1.5 text-left hover:bg-hud-raised disabled:cursor-default disabled:hover:bg-transparent"
            >
                {hint ? (
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <span className="cursor-help underline decoration-hud-muted decoration-dotted underline-offset-4">
                                    {label}
                                </span>
                            </TooltipTrigger>
                            <TooltipContent>{hint}</TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                ) : (
                    <span>{label}</span>
                )}
                <span className="hud-num text-lg text-hud-ink">{value}</span>
            </HudButton>
            {note && <p className="px-1 pb-1.5 text-sm text-hud-muted">{note}</p>}
            {open && lines && <Breakdown lines={lines} />}
        </div>
    );
}
