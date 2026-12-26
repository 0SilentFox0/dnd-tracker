'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import Link from 'next/link';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useWhatsNew } from '@/lib/hooks/onboarding';
import { useTranslator } from '@/lib/i18n/react/use-translator';

export function WhatsNewDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslator('whatsNew');

    const { entries, unseen, markSeen } = useWhatsNew();

    const [newIds, setNewIds] = useState<Set<string>>(() => new Set());

    // snapshot once per open: markSeen empties `unseen`
    const snapshot = useEffectEvent(() => {
        setNewIds(new Set(unseen.map((e) => e.id)));
        markSeen();
    });

    useEffect(() => {
        if (open) snapshot();
    }, [open]);

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={onOpenChange}
            title={t('ui.title')}
            hud
        >
            <ul className="space-y-4">
                {entries.map((e) => (
                    <li key={e.id}>
                        <p className="text-xs text-hud-muted">
                            {e.date}
                            {newIds.has(e.id) && t('ui.new')}
                        </p>
                        <p className="font-medium">{t(`${e.id}.title`)}</p>
                        <p className="text-sm text-hud-muted">
                            {t(`${e.id}.body`)}
                        </p>
                        {e.href && (
                            <Link
                                href={e.href}
                                className="text-sm text-hud-accent-fg hover:underline"
                                onClick={() => onOpenChange(false)}
                            >
                                {t('ui.open')}
                            </Link>
                        )}
                    </li>
                ))}
            </ul>
        </ResponsiveDialog>
    );
}
