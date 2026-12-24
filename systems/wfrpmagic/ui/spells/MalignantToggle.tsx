'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useMalignantToggle } from '@/systems/wfrp/hooks/magic/useMalignantToggle';
import type { BattleParticipant } from '@/types/battle';

export function MalignantToggle({
    participant,
}: {
    participant: BattleParticipant;
}) {
    const t = useTranslations('wfrpMagic.ui.malignant');

    const malignant = useMalignantToggle(participant);

    if (!malignant.available) return null;

    return (
        <div className="pb-2">
            <Button
                type="button"
                size="sm"
                variant="outline"
                aria-pressed={malignant.on}
                disabled={malignant.isPending}
                onClick={malignant.toggle}
            >
                {t(malignant.on ? 'off' : 'on')}
            </Button>
        </div>
    );
}
