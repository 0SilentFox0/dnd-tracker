'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Download, FileJson, Upload } from 'lucide-react';

import { ActionLabel, ICON_BELOW_LG } from '@/components/common/entity/ActionLabel';
import { ContentCopyButton } from '@/components/content-copy/ContentCopyButton';
import { Button } from '@/components/ui/button';
import { useContentTransferUrls } from '@/lib/hooks/content-import';
import type { ImportKind } from '@/types/content-import';

// csv-parse and the wizard load only when the dialog opens
const ContentImportWizard = dynamic(
    () => import('../ContentImportWizard').then((m) => m.ContentImportWizard),
    { ssr: false }
);

export function ContentTransferButtons({
    campaignId,
    kind,
}: {
    campaignId: string;
    kind: ImportKind;
}) {
    const t = useTranslations('contentImport.transfer');

    const [open, setOpen] = useState(false);

    const urls = useContentTransferUrls(campaignId, kind);

    return (
        <>
            <Button
                variant="outline"
                className={`text-xs whitespace-nowrap sm:text-sm ${ICON_BELOW_LG}`}
                title={t('import')}
                onClick={() => setOpen(true)}
            >
                <Upload className="h-4 w-4" />
                <ActionLabel>{t('import')}</ActionLabel>
            </Button>
            <Button
                variant="outline"
                className={`text-xs whitespace-nowrap sm:text-sm ${ICON_BELOW_LG}`}
                title={t('exportCsv')}
                asChild
            >
                <a href={urls.export} download>
                    <Download className="h-4 w-4" />
                    <ActionLabel>{t('exportCsv')}</ActionLabel>
                </a>
            </Button>
            <Button
                variant="outline"
                className={`text-xs whitespace-nowrap sm:text-sm ${ICON_BELOW_LG}`}
                title={t('compendium')}
                asChild
            >
                <Link href={`/campaigns/${campaignId}/dm/compendium`}>
                    <FileJson className="h-4 w-4" />
                    <ActionLabel>{t('compendium')}</ActionLabel>
                </Link>
            </Button>
            <ContentCopyButton campaignId={campaignId} kind={kind} />
            {open && (
                <ContentImportWizard
                    campaignId={campaignId}
                    kind={kind}
                    open={open}
                    onOpenChange={setOpen}
                />
            )}
        </>
    );
}
