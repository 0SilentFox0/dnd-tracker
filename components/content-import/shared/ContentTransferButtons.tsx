'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Download, FileJson, Upload } from 'lucide-react';

import { ActionLabel, ICON_ONLY } from '@/components/common/entity/ActionLabel';
import { ContentCopyButton } from '@/components/content-copy/ContentCopyButton';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { useContentTransferUrls } from '@/lib/hooks/content-import/transfer';
import { useCompendiumAvailable } from '@/lib/hooks/systems';
import { cn } from '@/lib/utils';
import type { ImportKind } from '@/types/content/import';

// csv-parse and the wizard load only when the dialog opens
const ContentImportWizard = dynamic(
    () => import('../ContentImportWizard').then((m) => m.ContentImportWizard),
    { ssr: false }
);

export function ContentTransferButtons({
    campaignId,
    kind,
    iconOnly = false,
}: {
    campaignId: string;
    kind: ImportKind;
    iconOnly?: boolean;
}) {
    const t = useTranslations('contentImport.transfer');

    const [open, setOpen] = useState(false);

    const urls = useContentTransferUrls(campaignId, kind);

    const compendium = useCompendiumAvailable(campaignId);

    return (
        <>
            <Button
                variant="outline"
                className={cn('text-xs whitespace-nowrap sm:text-sm', iconOnly && ICON_ONLY)}
                title={t('import')}
                onClick={() => setOpen(true)}
            >
                <Upload className="h-4 w-4" />
                <ActionLabel iconOnly={iconOnly}>{t('import')}</ActionLabel>
            </Button>
            <Button
                variant="outline"
                className={cn('text-xs whitespace-nowrap sm:text-sm', iconOnly && ICON_ONLY)}
                title={t('exportCsv')}
                asChild
            >
                <a href={urls.export} download>
                    <Download className="h-4 w-4" />
                    <ActionLabel iconOnly={iconOnly}>{t('exportCsv')}</ActionLabel>
                </a>
            </Button>
            {compendium && (
                <Button
                    variant="outline"
                    className={cn('text-xs whitespace-nowrap sm:text-sm', iconOnly && ICON_ONLY)}
                    title={t('compendium')}
                    asChild
                >
                    <Link href={`/campaigns/${campaignId}/dm/compendium`}>
                        <FileJson className="h-4 w-4" />
                        <ActionLabel iconOnly={iconOnly}>{t('compendium')}</ActionLabel>
                    </Link>
                </Button>
            )}
            <ContentCopyButton campaignId={campaignId} kind={kind} iconOnly={iconOnly} />
            <Presence show={open}>
                {(o) => (
                    <ContentImportWizard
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
