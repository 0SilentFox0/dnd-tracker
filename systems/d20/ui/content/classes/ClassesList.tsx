'use client';

import { useTranslations } from 'next-intl';
import { BookOpen, GraduationCap, Layers, Plus } from 'lucide-react';

import { CatalogArt } from '@/components/common/catalog/CatalogArt';
import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { GroupRail, type RailItem } from '@/components/common/rail/GroupRail';
import {
    EmptyState,
    ErrorState,
    LoadingState,
} from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import { useClassesList } from '@/systems/d20/hooks/classes/useClassesList';
import { ClassRow } from '@/systems/d20/ui/content/classes/ClassRow';
import { CreateClassDialog } from '@/systems/d20/ui/content/classes/CreateClassDialog';
import type { ClassCaster } from '@/types/classes';

export function ClassesList({ campaignId }: { campaignId: string }) {
    const t = useTranslations('classes');

    const list = useClassesList(campaignId);

    const canEdit = useCanEditContent();

    const { classes, visible, groups, stats, rail, search } = list;

    const hasClasses = classes.length > 0;

    const railItems: RailItem[] = groups.map((g) => ({
        key: g.name,
        label: t(`casters.${g.name as ClassCaster}`),
        count: g.items.length,
    }));

    return (
        <CatalogShell
            width="list"
            header={{
                title: t('page.title'),
                subtitle: t('page.subtitle', { count: classes.length }),
                actions: canEdit && (
                    <>
                        <ContentTransferButtons
                            campaignId={campaignId}
                            kind="classes"
                            iconOnly
                        />
                        <Button
                            onClick={() => list.createDialog.setOpen(true)}
                            className="text-xs whitespace-nowrap sm:text-sm"
                        >
                            <Plus className="h-4 w-4" />
                            {t('page.newClass')}
                        </Button>
                    </>
                ),
            }}
            banner={
                hasClasses
                    ? {
                          art: <CatalogArt name="classes" />,
                          stats: [
                              {
                                  key: 'classes',
                                  icon: <GraduationCap className="size-5" />,
                                  value: stats.classes,
                                  label: t('page.stats.classes'),
                              },
                              {
                                  key: 'subclasses',
                                  icon: <Layers className="size-5" />,
                                  value: stats.subclasses,
                                  label: t('page.stats.subclasses'),
                              },
                              {
                                  key: 'features',
                                  icon: <BookOpen className="size-5" />,
                                  value: stats.features,
                                  label: t('page.stats.features'),
                              },
                          ],
                      }
                    : undefined
            }
            toolbar={
                hasClasses ? (
                    <SearchInput
                        value={search.query.value}
                        onChange={search.query.set}
                        label={t('page.searchLabel')}
                        placeholder={t('page.searchPlaceholder')}
                    />
                ) : undefined
            }
            rail={
                hasClasses && stats.classes > 0
                    ? {
                          label: t('page.railLabel'),
                          node: (
                              <GroupRail
                                  items={railItems}
                                  selected={rail.selected}
                                  onSelect={rail.select}
                                  allLabel={t('page.railAll')}
                              />
                          ),
                      }
                    : undefined
            }
        >
            {list.loadError && !hasClasses ? (
                <ErrorState error={list.loadError} onRetry={list.reload} />
            ) : list.isLoading && !hasClasses ? (
                <LoadingState count={6} label={t('page.loading')} />
            ) : !hasClasses ? (
                <EmptyState
                    icon={GraduationCap}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription')}
                />
            ) : visible.length === 0 ? (
                <SearchEmptyState
                    query={search.query.value}
                    onClear={() => search.query.set('')}
                />
            ) : (
                visible.map((gameClass) => (
                    <ClassRow
                        key={gameClass.id}
                        gameClass={gameClass}
                        campaignId={campaignId}
                        onDelete={list.actions.deleteClass}
                    />
                ))
            )}

            {canEdit && (
                <CreateClassDialog
                    open={list.createDialog.open}
                    onOpenChange={list.createDialog.setOpen}
                    onCreateClass={list.actions.createClass}
                />
            )}
        </CatalogShell>
    );
}
