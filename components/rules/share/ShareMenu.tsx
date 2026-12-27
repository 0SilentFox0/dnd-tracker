'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { ArrowLeftRight, Download, FileUp, Library } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ExportDialog = dynamic(() =>
    import('./ExportDialog').then((m) => m.ExportDialog)
);

const ImportDialog = dynamic(() =>
    import('./ImportDialog').then((m) => m.ImportDialog)
);

type Open = 'export' | 'file' | 'campaign' | null;

export function ShareMenu({
    campaignId,
    unsaved,
}: {
    campaignId: string;
    /** The rules form holds changes the server has not seen */
    unsaved: boolean;
}) {
    const t = useTranslations('rulesShare');

    const [open, setOpen] = useState<Open>(null);

    const close = () => setOpen(null);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline">
                        <ArrowLeftRight aria-hidden />
                        {t('menu.title')}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-w-72">
                    <DropdownMenuItem onSelect={() => setOpen('export')}>
                        <Download aria-hidden />
                        {t('menu.save')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={unsaved}
                        onSelect={() => setOpen('file')}
                    >
                        <FileUp aria-hidden />
                        {t('menu.fromFile')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={unsaved}
                        onSelect={() => setOpen('campaign')}
                    >
                        <Library aria-hidden />
                        {t('menu.fromCampaign')}
                    </DropdownMenuItem>
                    {unsaved && (
                        <p className="px-2 py-1.5 text-xs text-hud-muted">
                            {t('import.unsaved')}
                        </p>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
            {open === 'export' && (
                <ExportDialog campaignId={campaignId} onClose={close} />
            )}
            {(open === 'file' || open === 'campaign') && (
                <ImportDialog
                    campaignId={campaignId}
                    from={open}
                    onClose={close}
                />
            )}
        </>
    );
}
