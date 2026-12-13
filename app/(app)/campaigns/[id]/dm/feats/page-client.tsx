'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Layers, Plus, Repeat, ScrollText } from 'lucide-react';

import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { BlankTome } from '@/components/common/illustrations';
import { GroupRail } from '@/components/common/rail/GroupRail';
import { EmptyState, LoadingState } from '@/components/common/states';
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
                        />
                        <Button
                            onClick={() => list.createDialog.setOpen(true)}
                            className="flex items-center gap-2"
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
                          art: (
                              <Image
                                  src="/catalog/feats-banner.webp"
                                  alt=""
                                  fill
                                  sizes="(min-width: 1200px) 1100px, 100vw"
                                  className="object-cover object-[center_40%]"
                              />
                          ),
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
                hasFeats && groups.length > 0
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
            {list.isLoading && !hasFeats ? (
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
