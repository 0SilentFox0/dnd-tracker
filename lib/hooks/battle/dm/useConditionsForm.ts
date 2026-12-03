'use client';

import { useState } from 'react';

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { CONDITION_LIMITS } from '@/lib/constants/battle';
import type { BattleConditionsBody } from '@/lib/hooks/battles';
import type { ConditionKey } from '@/lib/utils/battle/conditions';
import type { ConditionFormVocabulary } from '@/lib/utils/rules/systems/types-conditions';
import type { BattleParticipant } from '@/types/battle';

export const AUTO_SOURCE = 'auto';

const toInt = (v: string): number | undefined => {
    const n = parseInt(v, 10);

    return Number.isNaN(n) ? undefined : n;
};

const inRange = (n: number | undefined, max: number) =>
    n !== undefined && n >= 1 && n <= max;

export function useConditionsForm({
    participant,
    firstKey,
    hasSources,
    vocab,
    onSubmit,
}: {
    participant: BattleParticipant;
    firstKey: ConditionKey | '';
    hasSources: boolean;
    vocab?: ConditionFormVocabulary;
    onSubmit: (body: BattleConditionsBody) => void;
}) {
    const [selected, setSelected] = useState<ConditionKey | ''>(firstKey);

    const [rounds, setRounds] = useState('');

    const [levels, setLevels] = useState('1');

    const [saveOn, setSaveOn] = useState(false);

    const [saveAbility, setSaveAbility] = useState<AbilityKey>(
        vocab?.saveAbility ?? ABILITY_KEYS[0]
    );

    const [saveDc, setSaveDc] = useState('12');

    const [sourceId, setSourceId] = useState(AUTO_SOURCE);

    const participantId = participant.basicInfo.id;

    const dc = toInt(saveDc);

    const roundsCount = toInt(rounds);

    const levelsCount = toInt(levels);

    const levelsMax =
        selected === '' ? undefined : vocab?.maxLevels?.(selected);

    const valid =
        selected !== '' &&
        (rounds === '' || inRange(roundsCount, CONDITION_LIMITS.rounds)) &&
        (levelsMax === undefined || inRange(levelsCount, levelsMax)) &&
        (!saveOn || inRange(dc, CONDITION_LIMITS.dc));

    const showSource =
        (vocab?.sourced?.includes(selected) ?? false) && hasSources;

    const apply = () => {
        if (!valid) return;

        onSubmit({
            action: 'apply',
            participantId,
            condition: selected,
            rounds: roundsCount,
            ...(levelsMax !== undefined && { levels: levelsCount }),
            ...(showSource && sourceId !== AUTO_SOURCE && { sourceId }),
            ...(saveOn &&
                dc !== undefined && { saveEnds: { ability: saveAbility, dc } }),
        });
    };

    const remove = (condition: ConditionKey) =>
        onSubmit({ action: 'remove', participantId, condition });

    return {
        values: {
            selected,
            rounds,
            levels,
            saveOn,
            saveAbility,
            saveDc,
            sourceId,
        },
        set: {
            selected: setSelected,
            rounds: setRounds,
            levels: setLevels,
            saveOn: setSaveOn,
            saveAbility: setSaveAbility,
            saveDc: setSaveDc,
            sourceId: setSourceId,
        },
        valid,
        levelsMax,
        showSource,
        apply,
        remove,
    };
}
