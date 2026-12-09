'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { RichPageBook } from '../RichPageBook';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';

export function PageTableModal({
    open,
    onOpenChange,
    children,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
}) {
    const t = useTranslations('richPage.table');

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={onOpenChange}
            title={t('title')}
            size="lg"
            className="max-w-6xl"
        >
            <RichPageBook>
                <div className="loc-table-scroll max-h-[70dvh] overflow-y-auto">
                    {children}
                </div>
            </RichPageBook>
        </ResponsiveDialog>
    );
}
