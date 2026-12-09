'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { Accordion } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import { useSkillsList } from '@/systems/skilltrees/hooks';
import { SkillGroupAccordion } from '@/systems/skilltrees/ui/content/skills/list/SkillGroupAccordion';
import { SkillsListActions } from '@/systems/skilltrees/ui/content/skills/list/SkillsListActions';

export function SkillsList({ campaignId }: { campaignId: string }) {
    const t = useTranslations('skills.page');

    const { skills, isLoading, search, groups, actions } =
        useSkillsList(campaignId);

    const canEdit = useCanEditContent();

    const groupNames = groups.map((g) => g.name);

    const newSkillHref = `/campaigns/${campaignId}/dm/skills/new`;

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
            key={search.isActive ? groupNames.join('|') : 'all'}
            type="multiple"
            defaultValue={groupNames}
            className="space-y-2"
        >
            {groups.map((group) => (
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

    return (
        <HudPage width="list">
            <HudPageHeader
                title={t('title')}
                subtitle={t('subtitle')}
                actions={
                    canEdit && (
                        <SkillsListActions
                            campaignId={campaignId}
                            newSkillHref={newSkillHref}
                            skillCount={skills.length}
                            onDeleteAll={actions.removeAll}
                        />
                    )
                }
            />
            {canEdit && <OnboardingHint id="dm.skills" />}

            {isLoading && skills.length === 0 ? (
                <LoadingState count={6} label={t('loading')} />
            ) : skills.length === 0 ? (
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
            ) : (
                <>
                    {searchInput}
                    {groups.length === 0 ? (
                        <SearchEmptyState
                            query={search.query.value}
                            onClear={() => search.query.set('')}
                        />
                    ) : (
                        skillGroups
                    )}
                </>
            )}
        </HudPage>
    );
}
