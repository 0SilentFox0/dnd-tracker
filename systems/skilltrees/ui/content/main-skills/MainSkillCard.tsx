'use client';

import { useTranslations } from 'next-intl';
import { Edit, Trash2 } from 'lucide-react';

import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { ZoomableEntityIcon } from '@/components/common/entity/images/ZoomableEntityIcon';
import { HudCard } from '@/components/hud/page';
import type { MainSkill } from '@/systems/skilltrees/types';

interface MainSkillCardProps {
    mainSkill: MainSkill;
    campaignId: string;
    onDelete: (mainSkillId: string) => void;
}

export function MainSkillCard({
    mainSkill,
    campaignId,
    onDelete,
}: MainSkillCardProps) {
    const t = useTranslations();

    return (
        <HudCard
            link={{
                href: `/campaigns/${campaignId}/dm/system/main-skills/${mainSkill.id}`,
                label: mainSkill.name,
            }}
            accent={mainSkill.color}
            className="space-y-3"
        >
            <div>
                <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                        <h3 className="hud-sc flex items-center gap-2 text-hud-ink">
                            <div
                                className="h-4 w-4 shrink-0 rounded-full border-2 border-hud-line"
                                style={{ backgroundColor: mainSkill.color }}
                            />
                            {mainSkill.name}
                        </h3>
                        <p className="mt-2 text-sm break-all text-hud-muted">
                            {t('skills.mainSkills.card.id', {
                                id: mainSkill.id,
                            })}
                        </p>
                    </div>
                    <ActionsMenu
                        triggerSize="sm"
                        actions={[
                            {
                                label: t('common.actions.edit'),
                                icon: Edit,
                                href: `/campaigns/${campaignId}/dm/system/main-skills/${mainSkill.id}`,
                            },
                            {
                                label: t('common.actions.delete'),
                                icon: Trash2,
                                onSelect: () => onDelete(mainSkill.id),
                                destructive: true,
                            },
                        ]}
                    />
                </div>
            </div>
            <div>
                <div className="space-y-2">
                    <div>
                        <span className="text-sm font-semibold">
                            {t('skills.mainSkills.card.color')}
                        </span>
                        <div className="mt-1 flex items-center gap-2">
                            <div
                                className="h-8 w-8 rounded-sm border-2 border-hud-line"
                                style={{ backgroundColor: mainSkill.color }}
                            />
                            <span
                                className="rounded-full px-2 text-xs text-hud-bone"
                                style={{
                                    boxShadow: `inset 0 0 0 1px ${mainSkill.color}`,
                                }}
                            >
                                {mainSkill.color}
                            </span>
                        </div>
                    </div>
                    {mainSkill.icon && (
                        <div>
                            <span className="text-sm font-semibold">
                                {t('skills.mainSkills.card.icon')}
                            </span>
                            <ZoomableEntityIcon
                                src={mainSkill.icon}
                                name={mainSkill.name}
                                size={96}
                                emoji
                                className="mt-1 size-20 rounded-sm bg-hud-field text-3xl text-inherit"
                            />
                        </div>
                    )}
                </div>
            </div>
        </HudCard>
    );
}
