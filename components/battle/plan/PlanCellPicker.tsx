'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { cn } from '@/lib/utils';
import { cellKey } from '@/lib/utils/battle/grid';

const MAX_CELLS = 400;

interface PlanCellPickerProps {
    cells: string[];
    map: { cols: number; rows: number } | null;
    onChange: (cells: string[]) => void;
}

function CellGrid({
    cells,
    map,
    onChange,
}: PlanCellPickerProps & { map: { cols: number; rows: number } }) {
    const selected = new Set(cells);

    const toggle = (key: string) => {
        if (selected.has(key)) onChange(cells.filter((c) => c !== key));
        else if (cells.length < MAX_CELLS) onChange([...cells, key]);
    };

    return (
        <div
            role="group"
            className="grid gap-px overflow-auto rounded-lg bg-hud-rule p-px"
            style={{
                gridTemplateColumns: `repeat(${map.cols}, minmax(1.5rem, 1fr))`,
            }}
        >
            {Array.from({ length: map.cols * map.rows }, (_, i) => {
                const key = cellKey({ x: i % map.cols, y: Math.floor(i / map.cols) });

                const on = selected.has(key);

                return (
                    <HudButton
                        key={key}
                        type="button"
                        aria-label={key}
                        aria-pressed={on}
                        onClick={() => toggle(key)}
                        className={cn(
                            'ds-interactive aspect-square min-h-6 bg-hud-panel',
                            on &&
                                'border-2 border-dashed border-hud-accent bg-hud-accent/25'
                        )}
                    />
                );
            })}
        </div>
    );
}

export function PlanCellPicker({ cells, map, onChange }: PlanCellPickerProps) {
    const t = useTranslations('battlePlan');

    const [open, setOpen] = useState(false);

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!map}
                onClick={() => setOpen(true)}
            >
                {t('cells.pick')}
            </Button>
            <span className="text-sm text-hud-muted">
                {t('cells.count', { count: cells.length })}
            </span>
            {cells.length > 0 && (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onChange([])}
                >
                    {t('cells.clear')}
                </Button>
            )}
            {map && (
                <ResponsiveDialog
                    open={open}
                    onOpenChange={setOpen}
                    hud
                    size="lg"
                    title={t('cells.pick')}
                    description={t('cells.hint')}
                    footer={
                        <Button type="button" onClick={() => setOpen(false)}>
                            {t('cells.done')}
                        </Button>
                    }
                >
                    <CellGrid cells={cells} map={map} onChange={onChange} />
                </ResponsiveDialog>
            )}
        </div>
    );
}
