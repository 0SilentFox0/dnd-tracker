'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { History } from 'lucide-react';

import type { SectionLabel } from './useVersionLabels';

import { SlotLoading } from '@/components/common/states/SlotLoading';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useRulesHistory } from '@/lib/hooks/campaigns';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const HistoryBody = dynamic(
    () => import('./HistoryBody').then((m) => m.HistoryBody),
    { loading: SlotLoading }
);

export function RulesHistoryDialog({
    campaignId,
    isDirty,
    labelOf,
    onRestored,
}: {
    campaignId: string;
    /** The form has unsaved changes */
    isDirty: boolean;
    labelOf: SectionLabel;
    onRestored: () => void;
}) {
    const t = useTranslator('rulesBuilder');

    const [open, setOpen] = useState(false);

    const [selected, setSelected] = useState<number | null>(null);

    const history = useRulesHistory(campaignId, { open, selected });

    const { list, preview, restore } = history;

    const version = list.versions.find((v) => v.number === selected);

    const offered =
        !!version &&
        !version.isCurrent &&
        !!preview.data &&
        !preview.data.same;

    const blocked =
        isDirty ||
        !!preview.data?.restore.blocked ||
        preview.isLoading ||
        restore.isPending;

    const changeOpen = (next: boolean) => {
        setOpen(next);

        if (!next) setSelected(null);
    };

    const run = async () => {
        if (!(await restore.run())) return;

        onRestored();
        setSelected(null);
    };

    const footer = version ? (
        <>
            <Button
                type="button"
                variant="outline"
                onClick={() => setSelected(null)}
            >
                {t('history.cancel')}
            </Button>
            {offered && (
                <Button
                    type="button"
                    disabled={blocked}
                    onClick={() => void run()}
                >
                    {t('history.restore')}
                </Button>
            )}
        </>
    ) : undefined;

    return (
        <>
            <Button type="button" variant="outline" onClick={() => setOpen(true)}>
                <History aria-hidden />
                {t('history.button')}
            </Button>
            <ResponsiveDialog
                open={open}
                onOpenChange={changeOpen}
                title={t('history.title')}
                footer={footer}
                size="lg"
                hud
            >
                <HistoryBody
                    version={version}
                    history={history}
                    offered={offered}
                    isDirty={isDirty}
                    labelOf={labelOf}
                    onSelect={setSelected}
                />
            </ResponsiveDialog>
        </>
    );
}
