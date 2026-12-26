'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ARTIFACT_SLOT_VALUES } from '@/lib/constants/content/artifacts';
import { useUpdateArtifact } from '@/lib/hooks/artifacts';
import { useNotify } from '@/lib/hooks/common';
import type { ArtifactCardData } from '@/types/content/artifacts';

export function ArtifactSlotSelect({
    campaignId,
    artifact,
    compact,
}: {
    campaignId: string;
    artifact: Pick<ArtifactCardData, 'id' | 'slot'>;
    compact?: boolean;
}) {
    const t = useTranslations('artifacts');

    const notify = useNotify();

    const update = useUpdateArtifact(campaignId);

    const [slot, setSlot] = useState(artifact.slot);

    const handleSlotChange = (newSlot: string) => {
        if (newSlot === slot) return;

        const prev = slot;

        setSlot(newSlot);
        update.mutate(
            { artifactId: artifact.id, data: { slot: newSlot } },
            {
                onError: () => {
                    setSlot(prev);
                    void notify(t('card.slotChangeFailed'));
                },
            }
        );
    };

    return (
        <Select
            value={slot}
            onValueChange={handleSlotChange}
            disabled={update.isPending}
        >
            <SelectTrigger
                aria-label={t('card.slotPlaceholder')}
                className={
                    compact
                        ? 'h-8 w-[140px] text-xs'
                        : 'h-9 w-full max-w-[180px]'
                }
            >
                <SelectValue placeholder={t('card.slotPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
                {ARTIFACT_SLOT_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                        {t(`slots.${value}`)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
