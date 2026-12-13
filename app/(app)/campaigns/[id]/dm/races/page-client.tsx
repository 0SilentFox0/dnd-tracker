'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { BookOpen, Dna, Plus, Tag } from 'lucide-react';

import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { BlankTome } from '@/components/common/illustrations';
import { GroupRail, type RailItem } from '@/components/common/rail/GroupRail';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { CreateRaceDialog } from '@/components/races/CreateRaceDialog';
import { RaceRow } from '@/components/races/RaceRow';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { groupDisplayName } from '@/lib/constants/ungrouped';
import { useCanEditContent } from '@/lib/hooks/common';
import { useRacesList } from '@/lib/hooks/races';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

export function DMRacesPageClient({
    campaignId,
    system,
}: {
    campaignId: string;
    system: SystemSelection;
}) {
    const t = useTranslations('races');

    const list = useRacesList(campaignId);

    const canEdit = useCanEditContent();

    const useSkillSummary = systemUiOf(system.key, system.modules).races
        ?.useSkillSummary;

    const { visible, groups, stats, rail, search, total } = list;

    const hasRaces = total > 0;

    const railItems: RailItem[] = groups.map((g) => ({
        key: g.name,
        label: groupDisplayName(g.name, t('page.noType')),
        count: g.items.length,
    }));

    return (
        <CatalogShell
            width="list"
            header={{
                title: t('page.title'),
                subtitle: t('page.subtitle', { count: total }),
                actions: canEdit && (
                    <>
                        <ContentTransferButtons
                            campaignId={campaignId}
                            kind="races"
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
                hasRaces
                    ? {
                          art: (
                              <Image
                                  src="/catalog/races-banner.webp"
                                  alt=""
                                  fill
                                  sizes="(min-width: 1200px) 1100px, 100vw"
                                  className="object-cover object-[center_40%]"
                              />
                          ),
                          stats: [
                              {
                                  key: 'races',
                                  icon: <Dna className="size-5" />,
                                  value: stats.races,
                                  label: t('page.stats.races'),
                              },
                              {
                                  key: 'traits',
                                  icon: <BookOpen className="size-5" />,
                                  value: stats.traits,
                                  label: t('page.stats.traits'),
                              },
                              {
                                  key: 'types',
                                  icon: <Tag className="size-5" />,
                                  value: stats.types,
                                  label: t('page.stats.types'),
                              },
                          ],
                      }
                    : undefined
            }
            toolbar={
                hasRaces ? (
                    <SearchInput
                        value={search.query.value}
                        onChange={search.query.set}
                        label={t('page.searchLabel')}
                        placeholder={t('page.searchPlaceholder')}
                    />
                ) : undefined
            }
            hint={canEdit && <OnboardingHint id="dm.races" />}
            rail={
                hasRaces && stats.types > 0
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
            {list.isLoading && !hasRaces ? (
                <LoadingState count={6} label={t('page.loading')} />
            ) : !hasRaces ? (
                <EmptyState
                    illustration={<BlankTome />}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription')}
                />
            ) : visible.length === 0 ? (
                <SearchEmptyState
                    query={search.query.value}
                    onClear={() => search.query.set('')}
                />
            ) : (
                visible.map((race) => (
                    <RaceRow
                        key={race.id}
                        race={race}
                        campaignId={campaignId}
                        onDelete={list.actions.deleteRace}
                        useSkillSummary={useSkillSummary}
                    />
                ))
            )}

            {canEdit && (
                <CreateRaceDialog
                    open={list.createDialog.open}
                    onOpenChange={list.createDialog.setOpen}
                    campaignId={campaignId}
                    onCreateRace={list.actions.createRace}
                    status={list.createDialog.status}
                />
            )}
        </CatalogShell>
    );
}
