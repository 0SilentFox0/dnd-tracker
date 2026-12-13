'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Award, ListChecks, Plus, Sparkles } from 'lucide-react';

import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { Button } from '@/components/ui/button';
import { useBackgroundsList } from '@/lib/hooks/backgrounds';
import { useCanEditContent } from '@/lib/hooks/common';
import { BackgroundRow } from '@/systems/d20/ui/content/backgrounds/BackgroundRow';
import { CreateBackgroundDialog } from '@/systems/d20/ui/content/backgrounds/CreateBackgroundDialog';

export function BackgroundsList({ campaignId }: { campaignId: string }) {
    const t = useTranslations('backgrounds');

    const list = useBackgroundsList(campaignId);

    const canEdit = useCanEditContent();

    const { search, stats } = list;

    const hasItems = list.items.length > 0;

    return (
        <CatalogShell
            width="list"
            header={{
                title: t('page.title'),
                subtitle: t('page.subtitle', { count: list.items.length }),
                actions: canEdit && (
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
                ),
            }}
            banner={
                hasItems
                    ? {
                          art: (
                              <Image
                                  src="/catalog/backgrounds-banner.webp"
                                  alt=""
                                  fill
                                  sizes="(min-width: 1200px) 1100px, 100vw"
                                  className="object-cover object-[center_40%]"
                              />
                          ),
                          stats: [
                              {
                                  key: 'backgrounds',
                                  icon: <Award className="size-5" />,
                                  value: stats.backgrounds,
                                  label: t('page.stats.backgrounds'),
                              },
                              {
                                  key: 'choices',
                                  icon: <ListChecks className="size-5" />,
                                  value: stats.choices,
                                  label: t('page.stats.choices'),
                              },
                              {
                                  key: 'skills',
                                  icon: <Sparkles className="size-5" />,
                                  value: stats.skills,
                                  label: t('page.stats.skills'),
                              },
                          ],
                      }
                    : undefined
            }
            toolbar={
                hasItems ? (
                    <SearchInput
                        value={search.query.value}
                        onChange={search.query.set}
                        label={t('page.searchLabel')}
                        placeholder={t('page.searchPlaceholder')}
                    />
                ) : undefined
            }
        >
            {list.isLoading && !hasItems ? (
                <LoadingState count={6} label={t('page.loading')} />
            ) : !hasItems ? (
                <EmptyState
                    icon={Award}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription')}
                />
            ) : search.items.length === 0 ? (
                <SearchEmptyState
                    query={search.query.value}
                    onClear={() => search.query.set('')}
                />
            ) : (
                search.items.map((background) => (
                    <BackgroundRow
                        key={background.id}
                        background={background}
                        campaignId={campaignId}
                        onDelete={canEdit ? list.remove : undefined}
                    />
                ))
            )}
            {canEdit && (
                <CreateBackgroundDialog
                    open={list.createDialog.open}
                    onOpenChange={list.createDialog.setOpen}
                    onCreateBackground={list.create}
                />
            )}
        </CatalogShell>
    );
}
