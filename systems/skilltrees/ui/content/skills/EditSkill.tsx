'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import {
    ErrorState,
    LoadingState,
    QueryState,
} from '@/components/common/states';
import { HudFormPage } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { SkillCreateForm } from '@/systems/skilltrees/ui/content/skills/form/SkillCreateForm';
import type { IdName } from '@/types/common';
import type { MainSkill } from '@/systems/skilltrees/types';
import { useSkill } from '@/systems/skilltrees/hooks';

interface EditSkillClientProps {
    campaignId: string;
    skillId: string;
    spells: IdName[];
    initialMainSkills: MainSkill[];
}

export function EditSkillClient({
    campaignId,
    skillId,
    spells,
    initialMainSkills,
}: EditSkillClientProps) {
    const t = useTranslations('skills.form');

    const query = useSkill(campaignId, skillId);

    if (query.isError) {
        return (
            <HudFormPage header={{ title: t('editTitle') }}>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
                <div className="p-4">
                    <Button variant="outline" asChild>
                        <Link href={`/campaigns/${campaignId}/dm/system/skills`}>
                            {t('backToLibrary')}
                        </Link>
                    </Button>
                </div>
            </HudFormPage>
        );
    }

    return (
        <QueryState
            query={query}
            loading={
                <HudFormPage header={{ title: t('editTitle') }}>
                    <LoadingState count={6} label={t('loading')} />
                </HudFormPage>
            }
        >
            {(skill) => (
                <SkillCreateForm
                    campaignId={campaignId}
                    spells={spells}
                    initialMainSkills={initialMainSkills}
                    initialData={skill}
                />
            )}
        </QueryState>
    );
}
