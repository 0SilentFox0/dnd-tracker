'use client';

import { groupRenameParts } from '@/components/common/entity/groups/group-rename';
import { GroupAccordion } from '@/components/common/entity/groups/GroupAccordion';
import { useSpellGroupActions } from '@/lib/hooks/systems-kit';
import type { Skill } from '@/systems/skilltrees/types';
import type { SkillCardActions } from '@/systems/skilltrees/ui/content/skills/list/SkillCard';
import { SkillGroupAccordionItem } from '@/systems/skilltrees/ui/content/skills/list/SkillGroupAccordionItem';
import type { SpellGroup } from '@/types/content/spells';

interface SkillGroupAccordionProps {
    groupName: string;
    skills: Skill[];
    campaignId: string;
    spellGroups: SpellGroup[];
    mainSkillColor?: string | null;
    actions?: SkillCardActions;
}

export function SkillGroupAccordion({
    groupName,
    skills,
    campaignId,
    spellGroups,
    mainSkillColor,
    actions: skillActions,
}: SkillGroupAccordionProps) {
    const groupId = spellGroups.find((g) => g.name === groupName)?.id;

    const actions = useSpellGroupActions({ campaignId, groupName, groupId });

    const { menu, renameDialog } = groupRenameParts(actions, {
        groupId,
        groupKey: groupName,
    });

    return (
        <GroupAccordion groupName={groupName} renameDialog={renameDialog}>
            <SkillGroupAccordionItem
                groupName={groupName}
                accent={mainSkillColor || undefined}
                groupMenu={menu}
                actions={skillActions}
                skills={skills}
                campaignId={campaignId}
            />
        </GroupAccordion>
    );
}
