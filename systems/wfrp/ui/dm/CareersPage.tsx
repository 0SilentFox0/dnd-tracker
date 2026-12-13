'use client';

import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Briefcase, Layers, Plus, Tag } from 'lucide-react';

import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { GroupRail, type RailItem } from '@/components/common/rail/GroupRail';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentCopyButton } from '@/components/content-copy/ContentCopyButton';
import { Button } from '@/components/ui/button';
import { groupDisplayName } from '@/lib/constants/ungrouped';
import { useCareersList } from '@/systems/wfrp/hooks/careers';
import { CareerEditPage } from '@/systems/wfrp/ui/careers/CareerEditPage';
import { CareerRow } from '@/systems/wfrp/ui/dm/CareerRow';

export function CareersPage({ campaignId }: { campaignId: string }) {
    const t = useTranslations('wfrpCareers');

    const list = useCareersList(campaignId);

    const router = useRouter();

    const listHref = usePathname();

    const selected = useSearchParams().get('career');

    const { careers, visible, groups, stats, rail, search } = list;

    const open = (key: string) =>
        router.push(`${listHref}?career=${encodeURIComponent(key)}`);

    const editing = careers.find((c) => c.id === selected);

    if (selected === 'new')
        return <CareerEditPage campaignId={campaignId} listHref={listHref} />;

    if (editing)
        return (
            <CareerEditPage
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
                actions: (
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
                ),
            }}
            banner={
                hasCareers
                    ? {
                          art: (
                              <Image
                                  src="/catalog/careers-banner.webp"
                                  alt=""
                                  fill
                                  sizes="(min-width: 1200px) 1100px, 100vw"
                                  className="object-cover object-[center_40%]"
                              />
                          ),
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
            {list.isLoading && !hasCareers ? (
                <LoadingState count={6} />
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
