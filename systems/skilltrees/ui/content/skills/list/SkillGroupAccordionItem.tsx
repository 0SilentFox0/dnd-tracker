'use client';

import { useTranslations } from 'next-intl';
import { Edit, X } from 'lucide-react';

import { GroupAccordionItem } from '@/components/common/entity/groups/GroupAccordionItem';
import { groupDisplayName } from '@/lib/constants/content/ungrouped';
import type { Skill } from '@/systems/skilltrees/types';
import type { SkillCardActions } from '@/systems/skilltrees/ui/content/skills/list/SkillCard';
import { SkillRow } from '@/systems/skilltrees/ui/content/skills/list/SkillRow';

export interface SkillGroupAccordionItemProps {
    groupName: string;
    accent?: string;
    groupMenu?: { onRename: () => void; onRemoveAll: () => void };
    actions?: SkillCardActions;
    skills: Skill[];
    campaignId: string;
}

export function SkillGroupAccordionItem({
    groupName,
    accent,
    groupMenu,
    actions,
    skills,
    campaignId,
}: SkillGroupAccordionItemProps) {
    const t = useTranslations();

    const menuActions = groupMenu
        ? [
              {
                  label: t('common.renameGroup.title'),
                  icon: Edit,
                  onSelect: groupMenu.onRename,
              },
              {
                  label: t('skills.group.removeAll'),
                  icon: X,
                  onSelect: groupMenu.onRemoveAll,
              },
          ]
        : undefined;

    const effects = skills.reduce(
        (sum, s) => sum + (s.abilitySummary?.length ?? 0),
        0
    );

    return (
        <GroupAccordionItem
            value={groupName}
            header={{
                title: groupDisplayName(groupName, t('skills.group.ungrouped')),
                countLabel: [
                    t('skills.group.count', { count: skills.length }),
                    t('skills.group.effects', { count: effects }),
                ].join(' · '),
                menuActions,
            }}
            accent={accent}
        >
            <div className="space-y-2 px-4 pb-4 sm:px-6">
                {skills.map((skill) => (
                    <SkillRow
                        key={skill.id}
                        skill={skill}
                        campaignId={campaignId}
                        actions={actions}
                    />
                ))}
            </div>
        </GroupAccordionItem>
    );
}
