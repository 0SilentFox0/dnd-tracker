'use client';

import { useTranslations } from 'next-intl';
import { Award, Plus } from 'lucide-react';

import { DmCardGrid, DmListBody } from '@/components/common/entity/DmListBody';
import { EmptyState } from '@/components/common/states';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useBackgroundsList } from '@/lib/hooks/backgrounds';
import { BackgroundCard } from '@/systems/d20/ui/content/backgrounds/BackgroundCard';
import { CreateBackgroundDialog } from '@/systems/d20/ui/content/backgrounds/CreateBackgroundDialog';

export function BackgroundsList({ campaignId }: { campaignId: string }) {
    const t = useTranslations('backgrounds');

    const list = useBackgroundsList(campaignId);

    const backgrounds = list.items;

    return (
        <HudPage width="list">
            <HudPageHeader
                title={t('page.title')}
                subtitle={t('page.subtitle', { count: backgrounds.length })}
                actions={
                    <>
                        <ContentTransferButtons
                            campaignId={campaignId}
                            kind="backgrounds"
                        />
                        <Button onClick={() => list.createDialog.setOpen(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t('page.create')}
                        </Button>
                    </>
                }
            />
            <DmListBody
                isLoading={list.isLoading}
                isEmpty={backgrounds.length === 0}
                loadingLabel={t('page.loading')}
                empty={
                    <EmptyState
                        icon={Award}
                        title={t('page.emptyTitle')}
                        description={t('page.emptyDescription')}
                    />
                }
            >
                <DmCardGrid>
                    {backgrounds.map((background) => (
                        <BackgroundCard
                            key={background.id}
                            background={background}
                            campaignId={campaignId}
                            onDelete={list.remove}
                        />
                    ))}
                </DmCardGrid>
            </DmListBody>
            <CreateBackgroundDialog
                open={list.createDialog.open}
                onOpenChange={list.createDialog.setOpen}
                onCreateBackground={list.create}
            />
        </HudPage>
    );
}
