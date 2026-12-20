'use client';

import { useTranslations } from 'next-intl';
import { Map as MapIcon } from 'lucide-react';

import { EmptyState } from '@/components/common/states';
import { HudPageHeader } from '@/components/hud/page';
import { Button } from '@/components/ui/button';

export function EditorEmptyView({
    campaignName,
    onCreate,
    onPaint,
    onGenerate,
}: {
    campaignName: string;
    onCreate: () => void;
    onPaint: () => void;
    onGenerate: () => void;
}) {
    const t = useTranslations('world');

    const te = useTranslations('terrain.world.entry');

    return (
        <>
            <HudPageHeader title={t('title')} subtitle={campaignName} />
            <EmptyState
                icon={MapIcon}
                title={t('editor.emptyTitle')}
                description={t('editor.emptyDescription')}
                action={
                    <div className="flex flex-wrap justify-center gap-2">
                        <Button onClick={onCreate}>{t('editor.upload')}</Button>
                        <Button variant="outline" onClick={onPaint}>
                            {te('paint')}
                        </Button>
                        <Button variant="outline" onClick={onGenerate}>
                            {te('generate')}
                        </Button>
                    </div>
                }
            />
        </>
    );
}
