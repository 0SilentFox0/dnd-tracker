'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Filter } from 'lucide-react';

import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { TooltipProvider } from '@/components/ui/tooltip';
import { TOOL_BAR, ToolPopover } from '@/components/world/nav/ToolButton';
import { cn } from '@/lib/utils';

/** Player view: the layer/trail filters live behind one collapsed button in the top-left corner. */
export function WorldFilterLegend({ children }: { children: ReactNode }) {
    const t = useTranslations('world.journey');

    const slot = useHudSlot();

    return (
        <TooltipProvider delayDuration={300}>
            <div
                data-slot="world-filter-legend"
                className={cn(
                    TOOL_BAR,
                    'pointer-events-auto',
                    !slot && 'absolute top-2 left-2 z-10'
                )}
            >
                <ToolPopover label={t('filters')} Icon={Filter}>
                    <div className="world-map-filter-sheet">{children}</div>
                </ToolPopover>
            </div>
        </TooltipProvider>
    );
}
