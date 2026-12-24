'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import type { SkillCardActions } from './SkillCard';
import { SkillMenu } from './SkillMenu';

import { AbilityFlowList } from '@/components/abilities/flow/AbilityFlow';
import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import type { Skill } from '@/systems/skilltrees/types';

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

    const [leaving, setLeaving] = useState(false);

    const abilitySummary = skill.abilitySummary ?? [];

    return (
        <CatalogRow
            leaving={leaving}
            icon={<CatalogMedallion src={skill.icon} name={skill.name} />}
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
                        onLeavingChange={setLeaving}
                    />
                ),
                action: writable && (
                    <Button variant="outline" size="sm" asChild>
                        <Link
                            href={`/campaigns/${campaignId}/dm/system/skills/${skill.id}`}
                        >
                            {t('common.actions.edit')}
                        </Link>
                    </Button>
                ),
            }}
        />
    );
}
