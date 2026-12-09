'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Printer } from 'lucide-react';

import { DeleteAllButton } from '@/components/common/dialogs/DeleteAllButton';
import { ActionLabel, ICON_ONLY } from '@/components/common/entity/ActionLabel';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { BlankTome } from '@/components/common/illustrations';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { HudChipTabs, HudPage, HudPageHeader } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { CreateSpellGroupDialog } from '@/components/spells/dialogs/CreateSpellGroupDialog';
import { SpellCatalog } from '@/components/spells/list/SpellCatalog';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import { useSpellsList } from '@/lib/hooks/spells';

export function DMSpellsPageClient({ campaignId }: { campaignId: string }) {
    const t = useTranslations('spells');

    const list = useSpellsList(campaignId);

    const canEdit = useCanEditContent();

    const count = list.spells.length;

    return (
        <HudPage width="wide">
            <HudPageHeader
                title={t('page.title')}
                subtitle={t('page.subtitle', { count })}
                actions={
                    <>
                        {canEdit && (
                            <>
                                <ContentTransferButtons
                                    campaignId={campaignId}
                                    kind="spells"
                                    iconOnly
                                />
                                <CreateSpellGroupDialog
                                    campaignId={campaignId}
                                />
                                <Button
                                    className="text-xs whitespace-nowrap sm:text-sm"
                                    asChild
                                >
                                    <Link
                                        href={`/campaigns/${campaignId}/dm/spells/new`}
                                    >
                                        {t('page.create')}
                                    </Link>
                                </Button>
                            </>
                        )}
                        {count > 0 && (
                            <Button
                                variant="outline"
                                className={`text-xs whitespace-nowrap sm:text-sm ${ICON_ONLY}`}
                                title={t('page.print')}
                                asChild
                            >
                                <Link
                                    data-tour="libraries.print"
                                    href={`/campaigns/${campaignId}/dm/print/spells`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <Printer className="h-4 w-4" />
                                    <ActionLabel>{t('page.print')}</ActionLabel>
                                </Link>
                            </Button>
                        )}
                        {canEdit && (
                        <DeleteAllButton
                            count={count}
                            noun={t('deleteAll.noun')}
                            confirm={{
                                label: t('deleteAll.label'),
                                description: t('deleteAll.description', {
                                    count,
                                }),
                            }}
                            actions={{ onConfirm: list.actions.removeAll }}
                        />
                        )}
                    </>
                }
            />
            {canEdit && <OnboardingHint id="dm.spells" />}
            {list.listFilter.tags.length > 0 && (
                <div data-tour="libraries.filters">
                    <HudChipTabs
                        ariaLabel={t('page.listAria')}
                        items={[
                            {
                                key: 'all',
                                label: t('page.filterAll'),
                                active: list.listFilter.value === null,
                                onSelect: () => list.listFilter.set(null),
                            },
                            ...list.listFilter.tags.map((tag) => ({
                                key: tag,
                                label: tag,
                                active: list.listFilter.value === tag,
                                onSelect: () => list.listFilter.set(tag),
                            })),
                        ]}
                    />
                </div>
            )}

            {list.isLoading && count === 0 ? (
                <LoadingState count={6} label={t('page.loading')} />
            ) : count === 0 ? (
                <EmptyState
                    illustration={<BlankTome />}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription')}
                />
            ) : (
                <>
                    <div data-tour="libraries.search">
                        <SearchInput
                            value={list.search.query.value}
                            onChange={list.search.query.set}
                            label={t('page.search')}
                        />
                    </div>
                    {list.view.groups.length === 0 ? (
                        <SearchEmptyState
                            query={list.search.query.value}
                            onClear={() => list.search.query.set('')}
                        />
                    ) : (
                        <SpellCatalog campaignId={campaignId} list={list} />
                    )}
                </>
            )}
        </HudPage>
    );
}
