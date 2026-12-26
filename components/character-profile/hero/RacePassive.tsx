'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { RacePassiveBlock } from '@/components/races/RaceInnateSections';
import { useRaces } from '@/lib/hooks/races';
import { normalizePassiveAbility } from '@/lib/utils/races/race-summary';

export function RacePassive() {
    const { campaignId, sheet } = useProfile();

    const t = useTranslations('characterProfile.skills');

    const { data: races = [] } = useRaces(campaignId);

    const race = races.find(
        (r) => r.name.trim() === sheet.identity.race.trim()
    );

    const passive = race ? normalizePassiveAbility(race) : null;

    if (!passive) return null;

    return (
        <section className="ds-panel space-y-3 rounded-xl p-4 sm:p-5">
            <h3 className="hud-title flex items-center gap-3 text-xl text-hud-ink">
                <EntityIcon
                    src={sheet.identity.raceIcon}
                    name={sheet.identity.race}
                    size={40}
                    className="size-10 rounded-lg text-base"
                />
                {t('race', { race: sheet.identity.race })}
            </h3>
            <RacePassiveBlock passive={passive} />
        </section>
    );
}
