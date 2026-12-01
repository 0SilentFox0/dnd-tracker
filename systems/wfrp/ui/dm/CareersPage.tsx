'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Briefcase, Plus } from 'lucide-react';

import { DmCardGrid, DmListBody } from '@/components/common/entity/DmListBody';
import { EmptyState } from '@/components/common/states';
import { ContentCopyButton } from '@/components/content-copy/ContentCopyButton';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useConfirm, useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import { useCareers, useDeleteCareer } from '@/systems/wfrp/hooks/careers';
import type { CareerData } from '@/systems/wfrp/rules/careers/types';
import { CareerEditPage } from '@/systems/wfrp/ui/careers/CareerEditPage';
import { CareerCard } from '@/systems/wfrp/ui/dm/CareerCard';

export function CareersPage({
    campaignId,
    canEdit = true,
}: {
    campaignId: string;
    canEdit?: boolean;
}) {
    const t = useTranslations('wfrpCareers');

    const tc = useTranslations('common.actions');

    const list = useCareers(campaignId);

    const remove = useDeleteCareer(campaignId);

    const confirm = useConfirm();

    const notify = useNotify();

    const router = useRouter();

    const listHref = usePathname();

    const selected = useSearchParams().get('career');

    const careers = list.data ?? [];

    const open = (key: string) =>
        router.push(`${listHref}?career=${encodeURIComponent(key)}`);

    const editing = careers.find((c) => c.id === selected);

    if (canEdit && selected === 'new')
        return <CareerEditPage campaignId={campaignId} listHref={listHref} />;

    if (canEdit && editing)
        return (
            <CareerEditPage
                campaignId={campaignId}
                career={editing}
                listHref={listHref}
            />
        );

    const onDelete = async (career: CareerData) => {
        if (
            !(await confirm({
                title: t('page.deleteTitle', { name: career.name }),
                description: t('page.deleteBody'),
                confirmLabel: tc('delete'),
                destructive: true,
            }))
        )
            return;

        try {
            await remove.mutateAsync(career.id);
        } catch (e) {
            await notify(errorMessage(e, t('page.deleteFailed')));
        }
    };

    return (
        <HudPage width="list">
            <HudPageHeader
                title={t('page.title')}
                subtitle={t('page.subtitle', { count: careers.length })}
                actions={
                    canEdit && (
                        <>
                            <ContentCopyButton
                                campaignId={campaignId}
                                kind="careers"
                            />
                            <Button
                                onClick={() => open('new')}
                                className="flex items-center gap-2"
                            >
                                <Plus className="h-4 w-4" />
                                {t('page.create')}
                            </Button>
                        </>
                    )
                }
            />

            <DmListBody
                isLoading={list.isLoading}
                isEmpty={careers.length === 0}
                empty={
                    <EmptyState
                        icon={Briefcase}
                        title={t('page.emptyTitle')}
                        description={t('page.emptyDescription')}
                    />
                }
            >
                <DmCardGrid>
                    {careers.map((career) => (
                        <CareerCard
                            key={career.id}
                            career={career}
                            canEdit={canEdit}
                            onOpen={() => open(career.id)}
                            onDelete={() => void onDelete(career)}
                        />
                    ))}
                </DmCardGrid>
            </DmListBody>
        </HudPage>
    );
}
