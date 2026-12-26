'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Briefcase, Layers, Plus, Tag } from 'lucide-react';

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
import { ContentCopyButton } from '@/components/content-copy/ContentCopyButton';
import { Button } from '@/components/ui/button';
import { groupDisplayName } from '@/lib/constants/ungrouped';
import { useCanEditContent } from '@/lib/hooks/common';
import { useCareersList } from '@/systems/wfrpcareers/hooks';
import { CareerEditPage } from '@/systems/wfrpcareers/ui/careers/CareerEditPage';
import { CareerRow } from '@/systems/wfrpcareers/ui/dm/CareerRow';

export function CareersPage({ campaignId }: { campaignId: string }) {
    const t = useTranslations('wfrpCareers');

    const list = useCareersList(campaignId);

    const writable = useCanEditContent();

    const router = useRouter();

    const listHref = usePathname();

    const selected = useSearchParams().get('career');

    const { careers, visible, groups, stats, rail, search } = list;

    const open = (key: string) =>
        router.push(`${listHref}?career=${encodeURIComponent(key)}`);

    const editing = careers.find((c) => c.id === selected);

    if (writable && selected === 'new')
        return (
            <CareerEditPage
                key="new"
                campaignId={campaignId}
                listHref={listHref}
            />
        );

    if (writable && editing)
        return (
            <CareerEditPage
                key={editing.id}
                campaignId={campaignId}
                career={editing}
                listHref={listHref}
            />
        );

    const hasCareers = careers.length > 0;

    const railItems: RailItem[] = groups.map((g) => ({
        key: g.name,
        label: groupDisplayName(g.name, t('page.noClass')),
        count: g.items.length,
    }));

    return (
        <CatalogShell
            width="list"
            header={{
                title: t('page.title'),
                subtitle: t('page.subtitle', { count: careers.length }),
                actions: writable && (
                    <>
                        <ContentCopyButton
                            iconOnly
                            campaignId={campaignId}
                            kind="careers"
                        />
                        <Button
                            onClick={() => open('new')}
                            className="text-xs whitespace-nowrap sm:text-sm"
                        >
                            <Plus className="h-4 w-4" />
                            {t('page.create')}
                        </Button>
                    </>
                ),
            }}
            banner={
                hasCareers
                    ? {
                          art: <CatalogArt name="careers" />,
                          stats: [
                              {
                                  key: 'careers',
                                  icon: <Briefcase className="size-5" />,
                                  value: stats.careers,
                                  label: t('page.stats.careers'),
                              },
                              {
                                  key: 'tiers',
                                  icon: <Layers className="size-5" />,
                                  value: stats.tiers,
                                  label: t('page.stats.tiers'),
                              },
                              {
                                  key: 'classes',
                                  icon: <Tag className="size-5" />,
                                  value: stats.classes,
                                  label: t('page.stats.classes'),
                              },
                          ],
                      }
                    : undefined
            }
            toolbar={
                hasCareers ? (
                    <SearchInput
                        value={search.query.value}
                        onChange={search.query.set}
                        label={t('page.searchLabel')}
                        placeholder={t('page.searchPlaceholder')}
                    />
                ) : undefined
            }
            rail={
                hasCareers && stats.classes > 0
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
            {list.loadError && !hasCareers ? (
                <ErrorState error={list.loadError} onRetry={list.reload} />
            ) : list.isLoading && !hasCareers ? (
                <LoadingState count={6} label={t('page.loading')} />
            ) : !hasCareers ? (
                <EmptyState
                    icon={Briefcase}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription')}
                />
            ) : visible.length === 0 ? (
                <SearchEmptyState
                    query={search.query.value}
                    onClear={() => search.query.set('')}
                />
            ) : (
                visible.map((career) => (
                    <CareerRow
                        key={career.id}
                        career={career}
                        onOpen={() => open(career.id)}
                        onDelete={() => void list.actions.deleteCareer(career)}
                    />
                ))
            )}
        </CatalogShell>
    );
}
