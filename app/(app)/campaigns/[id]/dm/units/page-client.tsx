'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Users } from 'lucide-react';

import { DeleteAllButton } from '@/components/common/dialogs/DeleteAllButton';
import { ActionLabel, ICON_ONLY } from '@/components/common/entity/ActionLabel';
import { BlankTome } from '@/components/common/illustrations';
import { EmptyState, LoadingState } from '@/components/common/states';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { Button } from '@/components/ui/button';
import { UnitCatalog } from '@/components/units/list/UnitCatalog';
import { UnitsToolbar } from '@/components/units/list/UnitsToolbar';
import { useCanEditContent } from '@/lib/hooks/common';
import { useUnitsList } from '@/lib/hooks/units';
import type { UnitListRow } from '@/lib/utils/units/view/list-row';

interface DMUnitsPageClientProps {
    campaignId: string;
    initialUnits: UnitListRow[];
}

export function DMUnitsPageClient({
    campaignId,
    initialUnits,
}: DMUnitsPageClientProps) {
    const t = useTranslations('units');

    const list = useUnitsList(campaignId, initialUnits);

    const canEdit = useCanEditContent();

    return (
        <HudPage width="wide">
            <HudPageHeader
                title={t('page.title')}
                subtitle={t('page.subtitle', { count: list.units.length })}
                actions={
                    <>
                        {canEdit && (
                            <ContentTransferButtons
                                campaignId={campaignId}
                                kind="units"
                                iconOnly
                            />
                        )}
                        <Button
                            variant="outline"
                            className={`text-xs whitespace-nowrap sm:text-sm ${ICON_ONLY}`}
                            title={t('page.addRace')}
                            asChild
                        >
                            <Link href={`/campaigns/${campaignId}/dm/races`}>
                                <Users className="size-4" />
                                <ActionLabel>{t('page.addRace')}</ActionLabel>
                            </Link>
                        </Button>
                        {canEdit && (
                            <Button
                                className="text-xs whitespace-nowrap sm:text-sm"
                                asChild
                            >
                                <Link
                                    href={`/campaigns/${campaignId}/dm/units/new`}
                                >
                                    {t('page.create')}
                                </Link>
                            </Button>
                        )}
                        {canEdit && (
                        <DeleteAllButton
                            count={list.units.length}
                            noun={t('deleteAll.noun')}
                            confirm={{
                                label: t('deleteAll.label'),
                                description: t('deleteAll.description', {
                                    count: list.units.length,
                                }),
                            }}
                            actions={{ onConfirm: list.actions.removeAll }}
                        />
                        )}
                    </>
                }
            >
                {list.units.length > 0 && (
                    <UnitsToolbar
                        query={list.filter.query}
                        onSearch={list.filter.search}
                        chips={list.view.chips}
                        selected={list.filter.raceFilter}
                        onToggle={list.filter.toggleRace}
                    />
                )}
            </HudPageHeader>
            {canEdit && <OnboardingHint id="dm.units" />}

            {list.isLoading && list.units.length === 0 ? (
                <LoadingState count={6} label={t('page.loading')} />
            ) : list.units.length === 0 ? (
                <EmptyState
                    illustration={<BlankTome />}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription')}
                />
            ) : list.view.groups.length === 0 ? (
                <p className="text-sm text-hud-muted">
                    {t('page.nothingFound')}
                </p>
            ) : (
                <UnitCatalog campaignId={campaignId} list={list} />
            )}
        </HudPage>
    );
}
