'use client';

import { useTranslations } from 'next-intl';

import type { SkillCardActions } from './SkillCard';
import { SkillCardActionsMenu } from './SkillCardActionsMenu';

import { useCanEditContent, useConfirm } from '@/lib/hooks/common';
import { useMainSkills, useUpdateSkill } from '@/lib/hooks/skills';
import type { Skill } from '@/types/skills';

export function SkillMenu({
    skill,
    campaignId,
    actions,
    onLeavingChange,
}: {
    skill: Skill;
    campaignId: string;
    actions?: SkillCardActions;
    onLeavingChange?: (leaving: boolean) => void;
}) {
    const t = useTranslations();

    const confirm = useConfirm();

    const writable = useCanEditContent();

    const { data: mainSkills = [] } = useMainSkills(campaignId);

    const updateSkillMutation = useUpdateSkill(campaignId);

    const { id: skillId, name: skillName } = skill;

    const { onDelete, onDuplicate } = actions ?? {};

    if (!writable) return null;

    const handleRemove = () =>
        confirm({
            title: t('skills.card.deleteTitle'),
            description: t('skills.card.deleteDescription', {
                name: skillName,
            }),
            confirmLabel: t('common.actions.delete'),
            destructive: true,
            onConfirm: async () => {
                onLeavingChange?.(true);

                try {
                    await onDelete?.(skillId);
                } catch (error) {
                    onLeavingChange?.(false);
                    throw error;
                }
            },
        });

    return (
        <SkillCardActionsMenu
            currentMainSkillId={skill.mainSkillId ?? null}
            mainSkills={mainSkills}
            actions={{
                onSelectMainSkill: (mainSkillId) =>
                    updateSkillMutation.mutate({
                        skillId,
                        data: { mainSkillData: { mainSkillId } },
                    }),
                onDuplicate: onDuplicate && (() => onDuplicate(skillId)),
                onDelete: onDelete && (() => void handleRemove()),
            }}
        />
    );
}
