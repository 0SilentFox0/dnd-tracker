'use client';

import { useTranslations } from 'next-intl';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';

const ROWS = [
    ['J / K', 'sections'],
    ['] / [', 'scenes'],
    ['T', 'drawer'],
    ['H', 'panel'],
    ['F', 'focus'],
    ['E', 'edit'],
    ['?', 'help'],
    ['N', 'nextRow'],
    ['M', 'sound'],
] as const;

export function DeskKeysDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslations('scenarioDesk.keys');

    return (
        <ResponsiveDialog
            hud
            size="sm"
            open={open}
            onOpenChange={onOpenChange}
            title={t('title')}
        >
            <dl className="sd-keys">
                {ROWS.map(([keys, label]) => (
                    <div key={label}>
                        <dt>{t(label)}</dt>
                        <dd>
                            <kbd>{keys}</kbd>
                        </dd>
                    </div>
                ))}
            </dl>
        </ResponsiveDialog>
    );
}
