'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Table } from 'lucide-react';

import { HudButton, HudIconButton } from '@/components/hud';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useRovingIndex } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

const COLS = 6;

const ROWS = 5;

export type TableSize = { rows: number; cols: number; header: boolean };

export function TableInsertPicker({
    disabled,
    onInsert,
}: {
    disabled: boolean;
    onInsert: (size: TableSize) => void;
}) {
    const t = useTranslations('worldLocation.table');

    const headerId = useId();

    const [open, setOpen] = useState(false);

    const [index, setIndex] = useState(5);

    const [header, setHeader] = useState(true);

    const rows = Math.floor(index / COLS) + 1;

    const cols = (index % COLS) + 1;

    const roving = useRovingIndex({
        count: COLS * ROWS,
        active: index,
        cols: COLS,
        onMove: setIndex,
    });

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <HudIconButton
                    aria-label={t('title')}
                    disabled={disabled}
                    tone="muted"
                    onMouseDown={(e) => e.preventDefault()}
                >
                    <Table className="size-4" />
                </HudIconButton>
            </PopoverTrigger>
            <PopoverContent className="w-auto space-y-2 p-3">
                <div
                    role="group"
                    aria-label={t('title')}
                    className="grid grid-cols-6 gap-1"
                    onKeyDown={roving.onKeyDown}
                >
                    {Array.from({ length: COLS * ROWS }, (_, i) => {
                        const r = Math.floor(i / COLS) + 1;

                        const c = (i % COLS) + 1;

                        return (
                            <HudButton
                                key={i}
                                ref={roving.itemRef(i)}
                                aria-label={`${r} × ${c}`}
                                tabIndex={roving.tabIndex(i)}
                                data-selected={r <= rows && c <= cols}
                                onMouseEnter={() => setIndex(i)}
                                onFocus={() => setIndex(i)}
                                onClick={() => {
                                    onInsert({ rows: r, cols: c, header });
                                    setOpen(false);
                                }}
                                className={cn(
                                    'size-8 rounded-sm border border-hud-line',
                                    r <= rows && c <= cols
                                        ? 'border-hud-accent bg-hud-accent/25'
                                        : 'bg-hud-inset'
                                )}
                            />
                        );
                    })}
                </div>
                <p aria-live="polite" className="text-center text-sm text-hud-ink">
                    {`${rows} × ${cols}`}
                </p>
                <div className="flex items-center gap-2">
                    <Checkbox
                        id={headerId}
                        checked={header}
                        onCheckedChange={(v) => setHeader(v === true)}
                    />
                    <Label variant="plain" htmlFor={headerId} className="text-sm">
                        {t('header')}
                    </Label>
                </div>
            </PopoverContent>
        </Popover>
    );
}
