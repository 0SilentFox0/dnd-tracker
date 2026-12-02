'use client';

import { useTranslations } from 'next-intl';
import { Map as MapIcon } from 'lucide-react';

import { EmptyState } from '@/components/common/states';
import { HudPageHeader } from '@/components/hud/page';
import { Button } from '@/components/ui/button';

export function EditorEmptyView({
    campaignName,
    onCreate,
}: {
    campaignName: string;
    onCreate: () => void;
}) {
    const t = useTranslations('world');

    return (
        <>
            <HudPageHeader title={t('title')} subtitle={campaignName} />
            <EmptyState
                icon={MapIcon}
                title={t('editor.emptyTitle')}
                description={t('editor.emptyDescription')}
                action={
                    <Button onClick={onCreate}>{t('editor.upload')}</Button>
                }
            />
        </>
    );
}
