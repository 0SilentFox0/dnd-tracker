'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Filter } from 'lucide-react';

import { TooltipProvider } from '@/components/ui/tooltip';
import { ToolPopover } from '@/components/world/nav/ToolButton';

/** Player view: the layer/trail filters live behind one collapsed button in the top-left corner. */
export function WorldFilterLegend({ children }: { children: ReactNode }) {
    const t = useTranslations('world.journey');

    return (
        <TooltipProvider delayDuration={300}>
            <div
                data-slot="world-filter-legend"
                className="world-glass pointer-events-auto absolute top-2 left-2 z-10 rounded-xl p-0.5"
            >
                <ToolPopover label={t('filters')} Icon={Filter}>
                    <div className="world-map-filter-sheet">{children}</div>
                </ToolPopover>
            </div>
        </TooltipProvider>
    );
}
