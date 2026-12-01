'use client';

import { groupRenameParts } from '@/components/common/entity/group-rename';
import { GroupAccordion } from '@/components/common/entity/GroupAccordion';
import type { SkillCardActions } from '@/components/skills/list/SkillCard';
import { useSpellGroupActions } from '@/lib/hooks/spells';
import { SkillGroupAccordionItem } from '@/systems/skilltrees/ui/content/skills/list/SkillGroupAccordionItem';
import type { Skill } from '@/types/skills';
import type { SpellGroup } from '@/types/spells';

interface SkillGroupAccordionProps {
    groupName: string;
    skills: Skill[];
    campaignId: string;
    spellGroups: SpellGroup[];
    mainSkillColor?: string | null;
    actions?: SkillCardActions;
    canEdit?: boolean;
}

export function SkillGroupAccordion({
    groupName,
    skills,
    campaignId,
    spellGroups,
    mainSkillColor,
    actions: skillActions,
    canEdit = true,
}: SkillGroupAccordionProps) {
    const groupId = spellGroups.find((g) => g.name === groupName)?.id;

    const actions = useSpellGroupActions({ campaignId, groupName, groupId });

    const { menu, renameDialog } = groupRenameParts(actions, {
        groupId,
        groupKey: groupName,
        canEdit,
    });

    return (
        <GroupAccordion
            groupName={groupName}
            canEdit={canEdit}
            renameDialog={renameDialog}
        >
            <SkillGroupAccordionItem
                groupName={groupName}
                accent={mainSkillColor || undefined}
                groupMenu={menu}
                actions={skillActions}
                skills={skills}
                campaignId={campaignId}
                canEdit={canEdit}
            />
        </GroupAccordion>
    );
}
