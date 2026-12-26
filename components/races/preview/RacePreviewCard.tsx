'use client';

import { useTranslations } from 'next-intl';

import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { HudPill } from '@/components/hud/page';
import { raceCreatureType } from '@/lib/utils/races/catalog-stats';
import {
    modifiedAbilityScores,
    normalizePassiveAbility,
} from '@/lib/utils/races/race-summary';
import type { Race } from '@/types/content/races';

export function RacePreviewCard({ race }: { race: Race }) {
    const t = useTranslations('races.card');

    const passive = normalizePassiveAbility(race);

    const modifiers = modifiedAbilityScores(passive);

    const abilities = race.abilities?.length ?? 0;

    const description = passive?.description;

    return (
        <EntityPreviewCard
            heading={{
                name: race.name ?? '',
                title: race.name || '…',
                eyebrow: raceCreatureType(race) ?? undefined,
            }}
            portrait={{ src: race.icon ?? null }}
        >
            {(modifiers.length > 0 || abilities > 0) && (
                <div className="flex flex-wrap items-center gap-1.5">
                    {modifiers.map((ability) => (
                        <HudPill key={ability.key} tone="accent">
                            {ability.abbreviation}
                        </HudPill>
                    ))}
                    {abilities > 0 && (
                        <HudPill>
                            {t('abilitiesCount', { count: abilities })}
                        </HudPill>
                    )}
                </div>
            )}
            {description && (
                <p className="line-clamp-5 text-sm break-words text-hud-ink/90">
                    {description}
                </p>
            )}
        </EntityPreviewCard>
    );
}
