'use client';

import { useTranslations } from 'next-intl';
import { Network } from 'lucide-react';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { EmptyState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentTransferButtons } from '@/components/content-import/shared/ContentTransferButtons';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useMainSkillsList } from '@/systems/skilltrees/hooks';
import { CreateMainSkillDialog } from '@/systems/skilltrees/ui/content/main-skills/CreateMainSkillDialog';
import { MainSkillCard } from '@/systems/skilltrees/ui/content/main-skills/MainSkillCard';
import type { MainSkill } from '@/systems/skilltrees/types';

interface MainSkillsListProps {
    campaignId: string;
    initialMainSkills: MainSkill[];
}

export function MainSkillsList({
    campaignId,
    initialMainSkills,
}: MainSkillsListProps) {
    const t = useTranslations('skills.mainSkills.page');

    const { mainSkills, total, search, createDialog, actions } =
        useMainSkillsList(campaignId, initialMainSkills);

    return (
        <HudPage width="list">
            <HudPageHeader
                title={t('title')}
                subtitle={t('subtitle', { total })}
                actions={
                    <>
                        <ContentTransferButtons
                            campaignId={campaignId}
                            kind="main-skills"
                            iconOnly
                        />
                        <Button onClick={() => createDialog.setOpen(true)}>
                            {t('create')}
                        </Button>
                    </>
                }
            />

            {total === 0 ? (
                <EmptyState
                    icon={Network}
                    title={t('emptyTitle')}
                    description={t('emptyDescription')}
                />
            ) : (
                <>
                    <SearchInput
                        value={search.query.value}
                        onChange={search.query.set}
                        label={t('searchLabel')}
                    />
                    {mainSkills.length === 0 ? (
                        <SearchEmptyState
                            query={search.query.value}
                            onClear={() => search.query.set('')}
                        />
                    ) : (
                        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                            {mainSkills.map((mainSkill) => (
                                <MainSkillCard
                                    key={mainSkill.id}
                                    mainSkill={mainSkill}
                                    campaignId={campaignId}
                                    onDelete={(id) => void actions.remove(id)}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}

            <CreateMainSkillDialog
                open={createDialog.open}
                onOpenChange={createDialog.setOpen}
                campaignId={campaignId}
            />
        </HudPage>
    );
}
