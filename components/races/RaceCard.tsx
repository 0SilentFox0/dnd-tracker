'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Circle, Edit, Plus, Shield, Trash2 } from 'lucide-react';

import { RacePassiveBlock } from './RaceInnateSections';

import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { ZoomableEntityIcon } from '@/components/common/entity/ZoomableEntityIcon';
import { HudCard, HudPill } from '@/components/hud/page';
import { useNoSkillSummary } from '@/components/systems/compose';
import { abilityScoreTermKey } from '@/lib/constants/abilities';
import { useCanEditContent } from '@/lib/hooks/common';
import { useMainSkills, useSkills } from '@/lib/hooks/skills';
import {
    countRaceSkills,
    modifiedAbilityScores,
    normalizePassiveAbility,
    raceMainSkillsForDisplay,
} from '@/lib/utils/races/race-summary';
import type { Race } from '@/types/races';

interface RaceCardProps {
    race: Race;
    campaignId: string;
    onDelete?: (raceId: string) => void;
    canEdit?: boolean;
    useSkillSummary?: (
        campaignId: string,
        raceName: string
    ) => { treeSkillCount: number | null };
}

export function RaceCard({
    race,
    campaignId,
    onDelete,
    canEdit = true,
    useSkillSummary = useNoSkillSummary,
}: RaceCardProps) {
    const t = useTranslations('races');

    const writable = useCanEditContent();

    const tc = useTranslations('common');

    const tg = useTranslations('gameTerms');

    const { data: allSkills = [] } = useSkills(campaignId);

    const { data: mainSkills = [] } = useMainSkills(campaignId);

    const { treeSkillCount } = useSkillSummary(campaignId, race.name);

    const availableSkillsCount = useMemo(
        () => countRaceSkills(race, allSkills, treeSkillCount),
        [race, allSkills, treeSkillCount]
    );

    const disabledSkillsCount = Array.isArray(race.disabledSkills)
        ? race.disabledSkills.length
        : 0;

    const availableMainSkillsForDisplay = useMemo(
        () => raceMainSkillsForDisplay(race, mainSkills),
        [race, mainSkills]
    );

    const passiveAbility = normalizePassiveAbility(race);

    const modifiedAbilities = modifiedAbilityScores(passiveAbility);

    return (
        <HudCard
            link={
                canEdit
                    ? {
                          href: `/campaigns/${campaignId}/dm/races/${race.id}`,
                          label: race.name,
                      }
                    : undefined
            }
            accent={race.color ?? undefined}
            className="flex h-full flex-col gap-3"
        >
            <div>
                <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <ZoomableEntityIcon
                            src={race.icon}
                            name={race.name}
                            size={96}
                            className="size-20 rounded-lg text-2xl"
                        />
                        <h3 className="hud-sc truncate text-lg text-hud-ink">
                            {race.name}
                        </h3>
                    </div>
                    {canEdit && writable && (
                        <ActionsMenu
                            triggerSize="sm"
                            triggerClassName="h-8 w-8 p-0"
                            actions={[
                                {
                                    label: tc('actions.edit'),
                                    icon: Edit,
                                    href: `/campaigns/${campaignId}/dm/races/${race.id}`,
                                },
                                {
                                    label: tc('actions.delete'),
                                    icon: Trash2,
                                    onSelect: () => onDelete?.(race.id),
                                    destructive: true,
                                },
                            ]}
                        />
                    )}
                </div>
            </div>
            <div className="flex flex-1 flex-col gap-3">
                {availableMainSkillsForDisplay.length > 0 && (
                    <div className="space-y-2">
                        <p className="text-sm font-medium">
                            {t('card.availableSkills')}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {availableMainSkillsForDisplay.map((ms) => (
                                <span
                                    key={ms.id}
                                    className="inline-flex items-center rounded-full px-2 text-xs text-hud-bone"
                                    style={{
                                        boxShadow: `inset 0 0 0 1px ${ms.color}`,
                                    }}
                                    title={ms.name}
                                >
                                    {ms.name}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
                {(availableSkillsCount > 0 || disabledSkillsCount > 0) && (
                    <div className="flex flex-wrap gap-2">
                        {availableSkillsCount > 0 && (
                            <HudPill>
                                {t('card.skillsCount', {
                                    count: availableSkillsCount,
                                })}
                            </HudPill>
                        )}
                        {disabledSkillsCount > 0 && (
                            <HudPill>
                                {t('card.disabledCount', {
                                    count: disabledSkillsCount,
                                })}
                            </HudPill>
                        )}
                    </div>
                )}

                {passiveAbility && (
                    <div className="space-y-2">
                        <RacePassiveBlock passive={passiveAbility} />
                        {modifiedAbilities.length > 0 && (
                            <div className="mt-2">
                                <p className="mb-2 text-sm font-medium">
                                    {t('card.statModifiers')}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {modifiedAbilities.map((ability) => {
                                        const modifiers =
                                            passiveAbility.statModifiers?.[
                                                ability.key
                                            ];

                                        let iconToShow:
                                            | 'bonus'
                                            | 'nonNegative'
                                            | 'alwaysZero'
                                            | null = null;

                                        if (modifiers?.alwaysZero) {
                                            iconToShow = 'alwaysZero';
                                        } else if (modifiers?.nonNegative) {
                                            iconToShow = 'nonNegative';
                                        } else if (modifiers?.bonus) {
                                            iconToShow = 'bonus';
                                        }

                                        return (
                                            <div
                                                key={ability.key}
                                                className="flex items-center gap-1.5 rounded-lg bg-hud-field px-2 py-1"
                                                title={tg(
                                                    abilityScoreTermKey(
                                                        ability.key
                                                    )
                                                )}
                                            >
                                                <span className="text-xs font-semibold">
                                                    {ability.abbreviation}
                                                </span>
                                                {iconToShow && (
                                                    <div
                                                        className="flex items-center"
                                                        title={
                                                            iconToShow ===
                                                            'bonus'
                                                                ? t(
                                                                      'card.modBonus'
                                                                  )
                                                                : iconToShow ===
                                                                    'nonNegative'
                                                                  ? t(
                                                                        'card.modNonNegative'
                                                                    )
                                                                  : t(
                                                                        'card.modAlwaysZero'
                                                                    )
                                                        }
                                                    >
                                                        {iconToShow ===
                                                            'bonus' && (
                                                            <Plus className="h-3 w-3 text-hud-ink" />
                                                        )}
                                                        {iconToShow ===
                                                            'nonNegative' && (
                                                            <Shield className="h-3 w-3 text-[#8fd0e8]" />
                                                        )}
                                                        {iconToShow ===
                                                            'alwaysZero' && (
                                                            <Circle
                                                                className="h-3 w-3 text-hud-danger"
                                                                strokeWidth={2}
                                                                fill="none"
                                                            />
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                        {passiveAbility.statImprovements && (
                            <div className="mt-2">
                                <p className="text-sm font-medium">
                                    {t('card.statImprovements')}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {passiveAbility.statImprovements}
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {!passiveAbility && (
                    <p className="text-sm text-muted-foreground italic">
                        {t('card.noPassive')}
                    </p>
                )}
            </div>
        </HudCard>
    );
}
