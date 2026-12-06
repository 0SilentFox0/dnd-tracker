'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Maximize2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';

export function LocationTableFrame({
    onExpand,
    children,
}: {
    onExpand: () => void;
    children: ReactNode;
}) {
    const t = useTranslations('worldLocation.table');

    return (
        <div className="loc-table my-3">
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
