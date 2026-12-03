import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { ArmorClassField } from './ArmorClassField';
import { intOr } from './int-or';

import { LabeledInput } from '@/components/ui/labeled-input';
import { clampHeroInitiative } from '@/lib/constants/characters';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import { heroInitiativeRange } from '@/lib/utils/characters/initiative-range';
import type { SheetTotal } from '@/types/characters';

export function CharacterCombatParams({
    campaignId,
    combatStats: { data, set },
    classArmor,
    extraFields,
}: {
    campaignId: string;
    combatStats: CharacterFormBindings['combatStats'];
    classArmor?: SheetTotal | null;
    extraFields?: ReactNode;
}) {
    const t = useTranslations('characters.stats');

    const tc = useTranslations('gameTerms.stats');

    const { data: rules } = useCampaignRules(campaignId);

    const range = rules && heroInitiativeRange(rules);

    const initiativeRange = range && {
        heroMin: range.min,
        heroMax: range.max,
    };

    const { armorClass, initiative, speed, minTargets, maxTargets } = data;

    return (
        <div className="grid w-full grid-cols-2 items-start gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
            <ArmorClassField
                classArmor={classArmor}
                armorClass={armorClass}
                onChange={(v) => set('armorClass', v)}
            />
            <LabeledInput
                id="initiative"
                label={tc('initiative')}
                description={
                    initiativeRange
                        ? t('initiativeHint', {
                              min: initiativeRange.heroMin,
                              max: initiativeRange.heroMax,
                          })
                        : undefined
                }
                labelClassName="text-xs leading-tight"
                type="number"
                min={initiativeRange?.heroMin}
                max={initiativeRange?.heroMax}
                value={initiative}
                onChange={(e) =>
                    set('initiative', parseInt(e.target.value) || 0)
                }
                onBlur={() =>
                    initiativeRange &&
                    set(
                        'initiative',
                        clampHeroInitiative(initiative, initiativeRange)
                    )
                }
                containerClassName="w-full min-w-0"
                className="w-full"
            />
            <LabeledInput
                id="speed"
                label={tc('speed')}
                labelClassName="text-xs leading-tight"
                type="number"
                min="0"
                value={speed}
                onChange={(e) => set('speed', intOr(e.target.value, 30))}
                containerClassName="w-full min-w-0"
                className="w-full"
            />
            <LabeledInput
                id="minTargets"
                label={t('minTargets')}
                description={t('targetsHint')}
                labelClassName="text-xs leading-tight"
                type="number"
                min="1"
                value={minTargets}
                onChange={(e) =>
                    set('minTargets', parseInt(e.target.value) || 1)
                }
                containerClassName="w-full min-w-0"
                className="w-full"
            />
            <LabeledInput
                id="maxTargets"
                label={t('maxTargets')}
                description={t('targetsHint')}
                labelClassName="text-xs leading-tight"
                type="number"
                min="1"
                value={maxTargets}
                onChange={(e) =>
                    set('maxTargets', parseInt(e.target.value) || 1)
                }
                containerClassName="w-full min-w-0"
                className="w-full"
            />
            {extraFields}
        </div>
    );
}
