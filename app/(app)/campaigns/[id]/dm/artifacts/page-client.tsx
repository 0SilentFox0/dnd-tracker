'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Gem, Layers, Shield } from 'lucide-react';

import { ArtifactRow } from '@/components/artifacts/ArtifactRow';
import { DeleteAllArtifactsButton } from '@/components/artifacts/DeleteAllArtifactsButton';
import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { BlankTome } from '@/components/common/illustrations';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { HudSection } from '@/components/hud/form';
import { HudPanel } from '@/components/hud/page';
import { HudPill } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { systemUiOf } from '@/components/systems';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { useArtifactsCatalog } from '@/lib/hooks/artifacts';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

export function DMArtifactsPageClient({
    campaignId,
    system,
}: {
    campaignId: string;
    system: SystemSelection;
}) {
    const t = useTranslations('artifacts');

    const groupsUi = systemUiOf(system.key, system.modules).itemGroups;

    const catalog = useArtifactsCatalog(campaignId, groupsUi?.useGroups);

    const { search } = catalog;

    const noResults =
        search.isActive &&
        catalog.view.groups.length === 0 &&
        catalog.view.bySlot.length === 0;

    const slotKeys = catalog.view.bySlot.map((g) => g.slot).join('|');

    const newHref = `/campaigns/${campaignId}/dm/artifacts/new`;

    return (
        <CatalogShell
            width="list"
            header={{
                title: t('page.title'),
                subtitle: t('page.subtitle'),
                actions: (
                    <>
                        <ContentTransferButtons
                            campaignId={campaignId}
                            kind="artifacts"
                            iconOnly
                        />
                        <DeleteAllArtifactsButton
                            campaignId={campaignId}
                            artifactsCount={catalog.count}
                        />
                        {groupsUi && <groupsUi.Link campaignId={campaignId} />}
                        <Button className="whitespace-nowrap" asChild>
                            <Link href={newHref}>{t('page.create')}</Link>
                        </Button>
                    </>
                ),
            }}
            banner={
                catalog.isEmpty
                    ? undefined
                    : {
                          stats: [
                              {
                                  key: 'artifacts',
                                  icon: <Gem className="size-5" />,
                                  value: catalog.stats.artifacts,
                                  label: t('page.stats.artifacts'),
                              },
                              {
                                  key: 'sets',
                                  icon: <Layers className="size-5" />,
                                  value: catalog.stats.sets,
                                  label: t('page.stats.sets'),
                              },
                              {
                                  key: 'slots',
                                  icon: <Shield className="size-5" />,
                                  value: catalog.stats.slots,
                                  label: t('page.stats.slots'),
                              },
                          ],
                      }
            }
            toolbar={
                catalog.isEmpty ? undefined : (
                    <SearchInput
                        value={search.query.value}
                        onChange={search.query.set}
                        label={t('page.searchLabel')}
                        placeholder={t('page.searchPlaceholder')}
                    />
                )
            }
            hint={<OnboardingHint id="dm.artifacts" />}
        >
            {catalog.isLoading && catalog.isEmpty ? (
                <LoadingState count={6} label={t('page.loading')} />
            ) : catalog.isEmpty ? (
                <EmptyState
                    className="bg-hud-panel"
                    illustration={<BlankTome />}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyHint')}
                    action={
                        <Button asChild>
                            <Link href={newHref}>{t('page.createFirst')}</Link>
                        </Button>
                    }
                />
            ) : (
                <>
                    {noResults && (
                        <SearchEmptyState
                            query={search.query.value}
                            onClear={() => search.query.set('')}
                        />
                    )}
                    {groupsUi && (
                        <groupsUi.Panel
                            campaignId={campaignId}
                            groups={catalog.view.groups}
                        />
                    )}

                    {catalog.view.bySlot.length > 0 && (
                        <HudPanel>
                            <HudSection title={t('page.ungroupedSection')}>
                                <Accordion
                                    key={search.isActive ? slotKeys : 'all'}
                                    type="multiple"
                                    defaultValue={
                                        search.isActive
                                            ? catalog.view.bySlot.map(
                                                  (g) => g.slot
                                              )
                                            : []
                                    }
                                    className="w-full space-y-2"
                                >
                                    {catalog.view.bySlot.map(
                                        ({ slot, artifacts }) => (
                                            <AccordionItem
                                                key={slot}
                                                value={slot}
                                                className="rounded-lg border last:border-b"
                                            >
                                                <AccordionTrigger className="px-4 hover:no-underline">
                                                    <span className="text-xs whitespace-nowrap sm:text-sm">
                                                        {t(`slots.${slot}`)}
                                                        <HudPill className="text-xs">
                                                            {artifacts.length}
                                                        </HudPill>
                                                    </span>
                                                </AccordionTrigger>
                                                <AccordionContent className="px-3">
                                                    <div className="space-y-3 pt-2">
                                                        {artifacts.map(
                                                            (artifact) => (
                                                                <ArtifactRow
                                                                    key={
                                                                        artifact.id
                                                                    }
                                                                    campaignId={
                                                                        campaignId
                                                                    }
                                                                    artifact={
                                                                        artifact
                                                                    }
                                                                />
                                                            )
                                                        )}
                                                    </div>
                                                </AccordionContent>
                                            </AccordionItem>
                                        )
                                    )}
                                </Accordion>
                            </HudSection>
                        </HudPanel>
                    )}
                </>
            )}
        </CatalogShell>
    );
}
