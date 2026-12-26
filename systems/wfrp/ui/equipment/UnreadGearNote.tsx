'use client';

import { useTranslations } from 'next-intl';

export function UnreadGearNote() {
    const t = useTranslations('wfrpEquipmentEditor');

    return (
        <p role="status" className="text-sm text-hud-danger">
            {t('unreadGear')}
        </p>
    );
}
