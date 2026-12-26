'use client';

import { useTranslations } from 'next-intl';

import { CatalogMedallion } from '@/components/common/catalog/CatalogMedallion';
import { CatalogRow } from '@/components/common/catalog/CatalogRow';
import {
    CatalogDeleteMenu,
    CatalogEditLink,
} from '@/components/common/catalog/CatalogRowActions';
import { HudPill } from '@/components/hud/page';
import { useNoSkillCount } from '@/components/systems/compose';
import { useCanEditContent } from '@/lib/hooks/common';
import { raceCreatureType } from '@/lib/utils/races/catalog-stats';
import {
    modifiedAbilityScores,
    normalizePassiveAbility,
} from '@/lib/utils/races/race-summary';
import type { Race } from '@/types/content/races';

interface RaceRowProps {
    race: Race;
    campaignId: string;
    onDelete?: (raceId: string) => void;
    leaving?: boolean;
    useSkillCount?: (campaignId: string, race: Race) => number;
}

export function RaceRow({
    race,
    campaignId,
    onDelete,
    leaving,
    useSkillCount = useNoSkillCount,
}: RaceRowProps) {
    const t = useTranslations('races');

    const writable = useCanEditContent();

    const skillsCount = useSkillCount(campaignId, race);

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
                    <CatalogDeleteMenu onDelete={() => onDelete?.(race.id)} />
                ),
                action: <CatalogEditLink href={href} />,
            }}
        />
    );
}
