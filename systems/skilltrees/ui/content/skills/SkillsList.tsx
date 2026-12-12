'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Layers, Sparkles, Zap } from 'lucide-react';

import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { GroupRail, type RailItem } from '@/components/common/rail/GroupRail';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { Accordion } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { groupDisplayName } from '@/lib/constants/ungrouped';
import { useCanEditContent } from '@/lib/hooks/common';
import { useSkillsList } from '@/systems/skilltrees/hooks';
import { SkillGroupAccordion } from '@/systems/skilltrees/ui/content/skills/list/SkillGroupAccordion';
import { SkillsListActions } from '@/systems/skilltrees/ui/content/skills/list/SkillsListActions';

export function SkillsList({ campaignId }: { campaignId: string }) {
    const t = useTranslations('skills.page');

    const tGroup = useTranslations('skills.group');

    const {
        skills,
        isLoading,
        search,
        groups,
        visibleGroups,
        stats,
        rail,
        actions,
    } = useSkillsList(campaignId);

    const canEdit = useCanEditContent();

    const groupNames = visibleGroups.map((g) => g.name);

    const newSkillHref = `/campaigns/${campaignId}/dm/skills/new`;

    const railItems: RailItem[] = groups.map((g) => ({
        key: g.name,
        label: groupDisplayName(g.name, tGroup('ungrouped')),
        count: g.skills.length,
    }));

    const searchInput = (
        <SearchInput
            value={search.query.value}
            onChange={search.query.set}
            label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
        />
    );

    const skillGroups = (
        <Accordion
            key={
                search.isActive || rail.selected ? groupNames.join('|') : 'all'
            }
            type="multiple"
            defaultValue={groupNames}
            className="space-y-2"
        >
            {visibleGroups.map((group) => (
                <SkillGroupAccordion
                    key={group.name}
                    groupName={group.name}
                    skills={group.skills}
                    campaignId={campaignId}
                    spellGroups={[]}
                    mainSkillColor={group.color}
                    actions={
                        canEdit
                            ? {
                                  onDelete: actions.deleteSkill,
                                  onDuplicate: actions.duplicateSkill,
                              }
                            : undefined
                    }
                />
            ))}
        </Accordion>
    );

    const hasSkills = skills.length > 0;

    return (
        <CatalogShell
            width="list"
            header={{
                title: t('title'),
                subtitle: t('subtitle'),
                actions: canEdit && (
                    <SkillsListActions
                        campaignId={campaignId}
                        newSkillHref={newSkillHref}
                        skillCount={skills.length}
                        onDeleteAll={actions.removeAll}
                    />
                ),
            }}
            banner={
                hasSkills
                    ? {
                          art: (
                              <Image
                                  src="/catalog/skills-banner.webp"
                                  alt=""
                                  fill
                                  sizes="(min-width: 1200px) 1100px, 100vw"
                                  className="object-cover object-[center_40%]"
                              />
                          ),
                          stats: [
                              {
                                  key: 'skills',
                                  icon: <Sparkles className="size-5" />,
                                  value: stats.skills,
                                  label: t('stats.skills'),
                              },
                              {
                                  key: 'categories',
                                  icon: <Layers className="size-5" />,
                                  value: stats.categories,
                                  label: t('stats.categories'),
                              },
                              {
                                  key: 'effects',
                                  icon: <Zap className="size-5" />,
                                  value: stats.effects,
                                  label: t('stats.effects'),
                              },
                          ],
                      }
                    : undefined
            }
            toolbar={hasSkills ? searchInput : undefined}
            hint={canEdit && <OnboardingHint id="dm.skills" />}
            rail={
                hasSkills && groups.length > 0
                    ? {
                          label: t('railLabel'),
                          node: (
                              <GroupRail
                                  items={railItems}
                                  selected={rail.selected}
                                  onSelect={rail.select}
                                  allLabel={t('railAll')}
                              />
                          ),
                      }
                    : undefined
            }
        >
            {isLoading && !hasSkills ? (
                <LoadingState count={6} label={t('loading')} />
            ) : !hasSkills ? (
                <EmptyState
                    icon={Sparkles}
                    title={t('emptyTitle')}
                    description={t('emptyDescription')}
                    action={
                        canEdit ? (
                            <Button asChild>
                                <Link href={newSkillHref}>
                                    {t('createFirst')}
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />
            ) : groups.length === 0 ? (
                <SearchEmptyState
                    query={search.query.value}
                    onClear={() => search.query.set('')}
                />
            ) : (
                skillGroups
            )}
        </CatalogShell>
    );
}
