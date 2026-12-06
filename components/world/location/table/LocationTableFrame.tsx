'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Maximize2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';

export function LocationTableFrame({
    onExpand,
    bar,
    barOpen = false,
    children,
}: {
    onExpand: () => void;
    bar?: ReactNode;
    barOpen?: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('worldLocation.table');

    return (
        <div className="loc-table relative my-3">
            {bar ? (
                <div
                    contentEditable={false}
                    data-slot="location-table-bar"
                    data-state={barOpen ? 'open' : 'closed'}
                    aria-hidden={!barOpen}
                    inert={!barOpen}
                    className="absolute bottom-full left-0 w-fit max-w-full z-[9] translate-y-0 rounded-lg border border-hud-line bg-hud-panel p-1 opacity-100 shadow-lg transition duration-150 ease-out data-[state=closed]:pointer-events-none data-[state=closed]:translate-y-1 data-[state=closed]:opacity-0 motion-reduce:transition-none"
                >
                    {bar}
                </div>
            ) : null}
            <div contentEditable={false} className="flex justify-end">
                <HudIconButton
                    aria-label={t('expand')}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={onExpand}
                >
                    <Maximize2 className="size-4" />
                </HudIconButton>
            </div>
            <div className="loc-table-scroll">{children}</div>
        </div>
    );
}
