'use client';

import { useTranslations } from 'next-intl';
import { Palette, Shapes, WandSparkles } from 'lucide-react';

import { CatalogArt } from '@/components/common/catalog/CatalogArt';
import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { BlankTome } from '@/components/common/illustrations';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { CreateSpellGroupDialog } from '@/components/spells/dialogs/CreateSpellGroupDialog';
import { SpellGroupRow } from '@/components/spells/groups/SpellGroupRow';
import { useSpellGroupsList } from '@/lib/hooks/spells';

export function DMSpellGroupsPageClient({
    campaignId,
}: {
    campaignId: string;
}) {
    const t = useTranslations('spells.schools');

    const list = useSpellGroupsList(campaignId);

    const { groups, all, stats, search } = list;

    const hasGroups = all.length > 0;

    return (
        <CatalogShell
            width="list"
            header={{
                title: t('title'),
                subtitle: t('subtitle'),
                actions: (
                    <>
                        <ContentTransferButtons
                            campaignId={campaignId}
                            kind="spell-groups"
                            iconOnly
                        />
                        <CreateSpellGroupDialog
                            campaignId={campaignId}
                            onGroupCreated={list.openGroup}
                        />
                    </>
                ),
            }}
            banner={
                hasGroups
                    ? {
                          art: (
                              <CatalogArt src="/rules/groups/magic-banner.webp" />
                          ),
                          stats: [
                              {
                                  key: 'groups',
                                  icon: <WandSparkles className="size-5" />,
                                  value: stats.groups,
                                  label: t('stats.groups'),
                              },
                              {
                                  key: 'icons',
                                  icon: <Shapes className="size-5" />,
                                  value: stats.withIcon,
                                  label: t('stats.withIcon'),
                              },
                              {
                                  key: 'colored',
                                  icon: <Palette className="size-5" />,
                                  value: stats.colored,
                                  label: t('stats.colored'),
                              },
                          ],
                      }
                    : undefined
            }
            toolbar={
                hasGroups ? (
                    <SearchInput
                        value={search.query.value}
                        onChange={search.query.set}
                        label={t('searchLabel')}
                        placeholder={t('searchPlaceholder')}
                    />
                ) : undefined
            }
        >
            {list.isLoading && !hasGroups ? (
                <LoadingState count={6} label={t('loading')} />
            ) : !hasGroups ? (
                <EmptyState
                    illustration={<BlankTome />}
                    title={t('emptyTitle')}
                    description={t('emptyDescription')}
                />
            ) : groups.length === 0 ? (
                <SearchEmptyState
                    query={search.query.value}
                    onClear={() => search.query.set('')}
                />
            ) : (
                groups.map((group) => (
                    <SpellGroupRow
                        key={group.id}
                        group={group}
                        campaignId={campaignId}
                    />
                ))
            )}
        </CatalogShell>
    );
}
