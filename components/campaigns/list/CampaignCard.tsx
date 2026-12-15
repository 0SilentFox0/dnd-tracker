'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { HudCard } from '@/components/hud/page';
import { useDeleteCampaignCard } from '@/lib/hooks/campaigns';
import { cn } from '@/lib/utils';

const COVER_CARD =
    'relative overflow-hidden !p-0 after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-hud-line after:transition-colors hover:after:border-hud-muted data-[tone=active]:after:border-hud-line';

interface CampaignCardProps {
    campaign: { id: string; name: string };
    canDelete: boolean;
    children: ReactNode;
}

export function CampaignCard({
    campaign,
    canDelete,
    children,
}: CampaignCardProps) {
    const t = useTranslations('campaigns.card');

    const { removed, gone, ask, isPending } = useDeleteCampaignCard(campaign);

    if (gone) return null;

    return (
        <HudCard
            className={cn(
                COVER_CARD,
                'transition-[opacity,scale] duration-250 ease-out motion-reduce:transition-none',
                removed && 'pointer-events-none scale-95 opacity-0'
            )}
        >
            {children}
            {canDelete && (
                <HudIconButton
                    type="button"
                    aria-label={t('delete')}
                    title={t('delete')}
                    disabled={isPending || removed}
                    onClick={() => void ask()}
                    className="absolute top-2 right-2 z-10 bg-hud-panel/90 hover:text-destructive"
                >
                    <Trash2 aria-hidden className="size-4" />
                </HudIconButton>
            )}
        </HudCard>
    );
}
