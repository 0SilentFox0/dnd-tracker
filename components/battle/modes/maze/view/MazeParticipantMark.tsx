'use client';

import { useTranslations } from 'next-intl';
import { VenetianMask } from 'lucide-react';

export function MazeParticipantMark({ className }: { className?: string }) {
    const t = useTranslations('battleDm.maze.toolbar');

    return <VenetianMask aria-label={t('illusion')} className={className} />;
}
