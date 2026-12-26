import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { ArmorClassField } from './ArmorClassField';

import { LabeledNumberInput } from '@/components/ui/labeled-input';
import { useCampaignRules } from '@/lib/hooks/systems-kit';
import {
    type CharacterFormBindings,
    heroInitiativeRange,
} from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import type { SheetTotal } from '@/types/characters/sheet';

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

    const { armorClass, initiative, speed, minTargets, maxTargets } = data;

    return (
        <div className="grid w-full grid-cols-2 items-start gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
            <ArmorClassField
                classArmor={classArmor}
                armorClass={armorClass}
                onChange={(v) => set('armorClass', v)}
            />
            <LabeledNumberInput
                id="initiative"
                label={tc('initiative')}
                description={
                    range
                        ? t('initiativeHint', { min: range.min, max: range.max })
                        : undefined
                }
                labelClassName="text-xs leading-tight"
                inputMode="text"
                min={range?.min}
                max={range?.max}
                emptyValue={0}
                value={initiative}
                onChange={(v) => set('initiative', v)}
                onBlur={() =>
                    range &&
                    set('initiative', clamp(initiative, range.min, range.max))
                }
                containerClassName="w-full min-w-0"
                className="w-full"
            />
            <LabeledNumberInput
                id="speed"
                label={tc('speed')}
                labelClassName="text-xs leading-tight"
                min={0}
                emptyValue={30}
                value={speed}
                onChange={(v) => set('speed', v)}
                containerClassName="w-full min-w-0"
                className="w-full"
            />
            <LabeledNumberInput
                id="minTargets"
                label={t('minTargets')}
                description={t('targetsHint')}
                labelClassName="text-xs leading-tight"
                min={1}
                emptyValue={1}
                value={minTargets}
                onChange={(v) => set('minTargets', v)}
                containerClassName="w-full min-w-0"
                className="w-full"
            />
            <LabeledNumberInput
                id="maxTargets"
                label={t('maxTargets')}
                description={t('targetsHint')}
                labelClassName="text-xs leading-tight"
                min={1}
                emptyValue={1}
                value={maxTargets}
                onChange={(v) => set('maxTargets', v)}
                containerClassName="w-full min-w-0"
                className="w-full"
            />
            {extraFields}
        </div>
    );
}
