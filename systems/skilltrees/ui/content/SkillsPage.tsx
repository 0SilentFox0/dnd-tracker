import { EditSkillClient } from './skills/EditSkill';
import { SkillCreateForm } from './skills/form/SkillCreateForm';
import { SkillsList } from './skills/SkillsList';
import { SkillsPrint, type SkillsPrintProps } from './skills/SkillsPrint';

import { ReadOnlyContent } from '@/components/common/shell/ReadOnlyContent';
import type { DmPageProps } from '@/components/systems/types';
import { SeedQuery } from '@/lib/providers/prefetched-query-client';
import { skillKeys } from '@/systems/skilltrees/hooks';
import type { MainSkill, Skill } from '@/systems/skilltrees/types';
import type { IdName } from '@/types/common';

interface SkillFormData {
    spells: IdName[];
    mainSkills: MainSkill[];
}

interface SkillListData {
    skills: Skill[];
    seededAt: number;
}

export function SkillsPage({ campaignId, view, data }: DmPageProps) {
    if (view?.type === 'print')
        return (
            <SkillsPrint
                {...(data as Omit<SkillsPrintProps, 'campaignId'>)}
                campaignId={campaignId}
            />
        );

    if (view?.type === 'new')
        return (
            <SkillCreateForm
                campaignId={campaignId}
                spells={(data as SkillFormData).spells}
            />
        );

    if (view?.type === 'edit') {
        const { spells, mainSkills } = data as SkillFormData;

        return (
            <ReadOnlyContent>
                <EditSkillClient
                    campaignId={campaignId}
                    skillId={view.id}
                    spells={spells}
                    initialMainSkills={mainSkills}
                />
            </ReadOnlyContent>
        );
    }

    const { skills, seededAt } = data as SkillListData;

    return (
        <SeedQuery
            queryKey={skillKeys.list(campaignId)}
            data={skills}
            seededAt={seededAt}
        >
            <SkillsList campaignId={campaignId} />
        </SeedQuery>
    );
}
