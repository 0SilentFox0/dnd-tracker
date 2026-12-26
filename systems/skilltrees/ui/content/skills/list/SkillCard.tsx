'use client';

import { type ReactNode, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { SkillMenu } from './SkillMenu';

import { AbilityFlowList } from '@/components/abilities/flow/AbilityFlow';
import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { HudCard } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import type { Skill } from '@/systems/skilltrees/types';

export interface SkillCardActions {
    onDelete?: (skillId: string) => Promise<unknown> | void;
    onDuplicate?: (skillId: string) => void;
}

export interface SkillCardProps {
    skill: Skill;
    campaignId: string;
    actions?: SkillCardActions;
    printMode?: boolean;
}

function SkillCardShell({
    printMode,
    leaving,
    children,
}: {
    printMode: boolean;
    leaving: boolean;
    children: ReactNode;
}) {
    return printMode ? (
        <div className="flex h-full flex-col justify-between rounded-lg border bg-card p-2 transition-shadow hover:shadow-lg">
            {children}
        </div>
    ) : (
        <HudCard
            state={{ leaving }}
            className="flex h-full flex-col justify-between bg-[color-mix(in_srgb,var(--color-hud-panel)_86%,black)] p-4">
            {children}
        </HudCard>
    );
}

export function SkillCard({
    skill,
    campaignId,
    actions,
    printMode = false,
}: SkillCardProps) {
    const t = useTranslations();

    const [leaving, setLeaving] = useState(false);

    const {
        id: skillId,
        name: skillName,
        description: skillDescription,
        icon: skillIcon,
        spell: skillSpell,
    } = skill;

    const abilitySummary = skill.abilitySummary ?? [];

    const card = (
        <SkillCardShell printMode={printMode} leaving={leaving}>
            <div>
                <div
                    className={`flex items-start gap-2 ${printMode ? 'mb-1.5' : 'mb-3'}`}
                >
                    {printMode ? (
                        skillIcon && (
                            <EntityIcon
                                src={skillIcon}
                                name={skillName}
                                size={64}
                                className="size-9 rounded-lg text-xl"
                            />
                        )
                    ) : (
                        <span className="metal-bronze flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[radial-gradient(var(--color-hud-raised),var(--color-hud-page))] p-0.5 shadow-[inset_0_0_0_2px_var(--m2)] sm:size-14">
                            <EntityIcon
                                src={skillIcon}
                                name={skillName}
                                size={56}
                                className="hud-sc size-full rounded-sm bg-transparent text-lg text-hud-ink"
                            />
                        </span>
                    )}
                    <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                            <h3
                                className={`min-w-0 flex-1 truncate font-semibold ${
                                    printMode
                                        ? 'text-xs leading-tight'
                                        : 'text-sm sm:text-base'
                                }`}
                            >
                                {skillName}
                            </h3>
                        </div>
                    </div>
                    {!printMode && (
                        <SkillMenu
                            skill={skill}
                            campaignId={campaignId}
                            actions={actions}
                            onLeavingChange={setLeaving}
                        />
                    )}
                </div>

                {skillDescription && (
                    <p
                        className={`text-muted-foreground ${
                            printMode
                                ? 'mb-1.5 text-xs leading-snug'
                                : 'mb-3 line-clamp-2 text-xs sm:text-sm'
                        }`}
                    >
                        {skillDescription}
                    </p>
                )}

                <div
                    className={
                        printMode ? 'mb-1.5 space-y-1' : 'mb-3 space-y-2'
                    }
                >
                    {abilitySummary.length > 0 && (
                        <AbilityFlowList lines={abilitySummary} />
                    )}

                    {skillSpell && (
                        <div className="text-xs text-muted-foreground">
                            <span className="font-semibold">
                                {t('skills.card.spellUpgrade')}
                            </span>{' '}
                            {skillSpell.name}
                        </div>
                    )}
                </div>
            </div>
            {!printMode && (
                <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs sm:text-sm"
                    asChild
                >
                    <Link
                        href={`/campaigns/${campaignId}/dm/system/skills/${skillId}`}
                    >
                        {t('common.actions.edit')}
                    </Link>
                </Button>
            )}
        </SkillCardShell>
    );

    return card;
}
