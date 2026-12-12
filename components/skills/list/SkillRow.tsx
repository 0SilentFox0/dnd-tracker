'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import type { SkillCardActions } from './SkillCard';
import { SkillMenu } from './SkillMenu';

import { AbilityFlowList } from '@/components/abilities/flow/AbilityFlow';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import type { Skill } from '@/types/skills';

export function SkillRow({
    skill,
    campaignId,
    actions,
}: {
    skill: Skill;
    campaignId: string;
    actions?: SkillCardActions;
}) {
    const t = useTranslations();

    const writable = useCanEditContent();

    const abilitySummary = skill.abilitySummary ?? [];

    return (
        <CatalogRow
            icon={
                <span className="metal-bronze flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[radial-gradient(var(--color-hud-raised),var(--color-hud-page))] p-0.5 shadow-[inset_0_0_0_2px_var(--m2)] sm:size-24">
                    <EntityIcon
                        src={skill.icon}
                        name={skill.name}
                        size={96}
                        className="hud-sc size-full rounded-sm bg-transparent text-2xl text-hud-ink"
                    />
                </span>
            }
            title={skill.name}
            description={skill.description || undefined}
            slots={{
                details: (abilitySummary.length > 0 || skill.spell) && (
                    <div className="space-y-2 pt-1">
                        {abilitySummary.length > 0 && (
                            <AbilityFlowList lines={abilitySummary} />
                        )}
                        {skill.spell && (
                            <div className="text-xs text-hud-muted">
                                <span className="font-semibold">
                                    {t('skills.card.spellUpgrade')}
                                </span>{' '}
                                {skill.spell.name}
                            </div>
                        )}
                    </div>
                ),
                aside: writable && (
                    <SkillMenu
                        skill={skill}
                        campaignId={campaignId}
                        actions={actions}
                    />
                ),
                action: writable && (
                    <Button variant="outline" size="sm" asChild>
                        <Link
                            href={`/campaigns/${campaignId}/dm/skills/${skill.id}`}
                        >
                            {t('common.actions.edit')}
                        </Link>
                    </Button>
                ),
            }}
        />
    );
}
