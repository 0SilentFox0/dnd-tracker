'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Copy } from 'lucide-react';

import { ActionLabel, ICON_ONLY } from '@/components/common/entity/ActionLabel';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { useContentCopyCampaigns } from '@/lib/hooks/content-copy';
import { cn } from '@/lib/utils';
import type { ContentCopyKind } from '@/types/content-copy';

const ContentCopyDialog = dynamic(
    () => import('./ContentCopyDialog').then((m) => m.ContentCopyDialog),
    { ssr: false }
);

export function ContentCopyButton({
    campaignId,
    kind,
    iconOnly = false,
}: {
    campaignId: string;
    kind: ContentCopyKind;
    iconOnly?: boolean;
}) {
    const t = useTranslations('contentCopy');

    const [open, setOpen] = useState(false);

    const campaigns = useContentCopyCampaigns(campaignId);

    if (!campaigns.data || campaigns.data.campaigns.length === 0) return null;

    return (
        <>
            <Button
                variant="outline"
                className={cn('text-xs whitespace-nowrap sm:text-sm', iconOnly && ICON_ONLY)}
                title={t('button')}
                onClick={() => setOpen(true)}
            >
                <Copy className="h-4 w-4" />
                <ActionLabel iconOnly={iconOnly}>{t('button')}</ActionLabel>
            </Button>
            <Presence show={open}>
                {(o) => (
                    <ContentCopyDialog
                        campaignId={campaignId}
                        kind={kind}
                        open={o}
                        onOpenChange={setOpen}
                    />
                )}
            </Presence>
        </>
    );
}
