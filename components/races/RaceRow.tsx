'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { HudPill } from '@/components/hud/page';
import { useNoSkillSummary } from '@/components/systems/compose';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import { useSkills } from '@/lib/hooks/skills';
import { raceCreatureType } from '@/lib/utils/races/catalog-stats';
import {
    countRaceSkills,
    modifiedAbilityScores,
    normalizePassiveAbility,
} from '@/lib/utils/races/race-summary';
import type { Race } from '@/types/races';

interface RaceRowProps {
    race: Race;
    campaignId: string;
    onDelete?: (raceId: string) => void;
    leaving?: boolean;
    useSkillSummary?: (
        campaignId: string,
        raceName: string
    ) => { treeSkillCount: number | null };
}

export function RaceRow({
    race,
    campaignId,
    onDelete,
    leaving,
    useSkillSummary = useNoSkillSummary,
}: RaceRowProps) {
    const t = useTranslations('races');

    const tc = useTranslations('common.actions');

    const writable = useCanEditContent();

    const { data: allSkills = [] } = useSkills(campaignId);

    const { treeSkillCount } = useSkillSummary(campaignId, race.name);

    const skillsCount = useMemo(
        () => countRaceSkills(race, allSkills, treeSkillCount),
        [race, allSkills, treeSkillCount]
    );

    const disabledCount = Array.isArray(race.disabledSkills)
        ? race.disabledSkills.length
        : 0;

    const passive = normalizePassiveAbility(race);

    const modifiers = modifiedAbilityScores(passive);

    const href = `/campaigns/${campaignId}/dm/races/${race.id}`;

    const hasPills =
        skillsCount > 0 || disabledCount > 0 || modifiers.length > 0;

    return (
        <CatalogRow
            leaving={leaving}
            icon={<CatalogMedallion src={race.icon} name={race.name} />}
            title={race.name}
            eyebrow={raceCreatureType(race) ?? undefined}
            description={passive?.description || undefined}
            slots={{
                details: hasPills && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {skillsCount > 0 && (
                            <HudPill>
                                {t('card.skillsCount', { count: skillsCount })}
                            </HudPill>
                        )}
                        {disabledCount > 0 && (
                            <HudPill>
                                {t('card.disabledCount', {
                                    count: disabledCount,
                                })}
                            </HudPill>
                        )}
                        {modifiers.map((ability) => (
                            <HudPill key={ability.key} tone="accent">
                                {ability.abbreviation}
                            </HudPill>
                        ))}
                    </div>
                ),
                aside: writable && (
                    <ActionsMenu
                        triggerSize="sm"
                        triggerClassName="h-8 w-8 p-0"
                        label={tc('more')}
                        actions={[
                            {
                                label: tc('delete'),
                                icon: Trash2,
                                onSelect: () => onDelete?.(race.id),
                                destructive: true,
                            },
                        ]}
                    />
                ),
                action: (
                    <Button variant="outline" size="sm" asChild>
                        <Link href={href}>
                            {writable ? tc('edit') : tc('open')}
                        </Link>
                    </Button>
                ),
            }}
        />
    );
}
