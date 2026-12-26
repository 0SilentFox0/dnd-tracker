'use client';

import { useTranslations } from 'next-intl';
import { Layers, Plus, Repeat, ScrollText } from 'lucide-react';

import { CatalogArt } from '@/components/common/catalog/CatalogArt';
import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { BlankTome } from '@/components/common/illustrations';
import { GroupRail } from '@/components/common/rail/GroupRail';
import {
    EmptyState,
    ErrorState,
    LoadingState,
} from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { CreateFeatDialog } from '@/components/feats/CreateFeatDialog';
import { FeatRow } from '@/components/feats/FeatRow';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import { useFeatsList } from '@/lib/hooks/feats';
import type { FeatType } from '@/types/choices';

export function DMFeatsPageClient({ campaignId }: { campaignId: string }) {
    const t = useTranslations('feats');

    const list = useFeatsList(campaignId);

    const canEdit = useCanEditContent();

    const { feats, all, stats, search, groups, rail } = list;

    const hasFeats = all.length > 0;

    return (
        <CatalogShell
            width="list"
            header={{
                title: t('page.title'),
                subtitle: t('page.subtitle', { count: all.length }),
                actions: canEdit && (
                    <>
                        <ContentTransferButtons
                            campaignId={campaignId}
                            kind="feats"
                            iconOnly
                        />
                        <Button
                            onClick={() => list.createDialog.setOpen(true)}
                            className="text-xs whitespace-nowrap sm:text-sm"
                        >
                            <Plus className="h-4 w-4" />
                            {t('page.create')}
                        </Button>
                    </>
                ),
            }}
            banner={
                hasFeats
                    ? {
                          art: <CatalogArt name="feats" />,
                          stats: [
                              {
                                  key: 'feats',
                                  icon: <ScrollText className="size-5" />,
                                  value: stats.feats,
                                  label: t('page.stats.feats'),
                              },
                              {
                                  key: 'types',
                                  icon: <Layers className="size-5" />,
                                  value: stats.types,
                                  label: t('page.stats.types'),
                              },
                              {
                                  key: 'repeatable',
                                  icon: <Repeat className="size-5" />,
                                  value: stats.repeatable,
                                  label: t('page.stats.repeatable'),
                              },
                          ],
                      }
                    : undefined
            }
            toolbar={
                hasFeats ? (
                    <SearchInput
                        value={search.query.value}
                        onChange={search.query.set}
                        label={t('page.searchLabel')}
                        placeholder={t('page.searchPlaceholder')}
                    />
                ) : undefined
            }
            rail={
                hasFeats && stats.feats > 0
                    ? {
                          label: t('page.railLabel'),
                          node: (
                              <GroupRail
                                  items={groups.map((g) => ({
                                      key: g.name,
                                      label: t(`types.${g.name as FeatType}`),
                                      count: g.items.length,
                                  }))}
                                  selected={rail.selected}
                                  onSelect={rail.select}
                                  allLabel={t('page.railAll')}
                              />
                          ),
                      }
                    : undefined
            }
        >
            {list.loadError && !hasFeats ? (
                <ErrorState error={list.loadError} onRetry={list.reload} />
            ) : list.isLoading && !hasFeats ? (
                <LoadingState count={6} label={t('page.loading')} />
            ) : !hasFeats ? (
                <EmptyState
                    illustration={<BlankTome />}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription')}
                />
            ) : feats.length === 0 ? (
                <SearchEmptyState
                    query={search.query.value}
                    onClear={() => search.query.set('')}
                />
            ) : (
                feats.map((feat) => (
                    <FeatRow
                        key={feat.id}
                        feat={feat}
                        campaignId={campaignId}
                        leaving={list.leavingIds.has(feat.id)}
                        onDelete={canEdit ? list.actions.deleteFeat : undefined}
                    />
                ))
            )}

            {canEdit && (
                <CreateFeatDialog
                    open={list.createDialog.open}
                    onOpenChange={list.createDialog.setOpen}
                    onCreateFeat={list.actions.createFeat}
                />
            )}
        </CatalogShell>
    );
}
