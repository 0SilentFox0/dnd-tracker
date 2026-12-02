'use client';

import { type FormEvent, useState } from 'react';

import type { AbilityKey } from '@/lib/constants/abilities';
import { CONDITION_LIMITS } from '@/lib/constants/battle';
import { MAX_EXHAUSTION } from '@/lib/constants/exhaustion';
import type { BattleConditionsBody } from '@/lib/hooks/battles';
import type { ConditionKey } from '@/lib/utils/battle/conditions';
import type { BattleParticipant } from '@/types/battle';

export const AUTO_SOURCE = 'auto';

const SOURCE_CONDITIONS: string[] = ['frightened', 'charmed'];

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
    onSubmit,
}: {
    participant: BattleParticipant;
    firstKey: ConditionKey | '';
    hasSources: boolean;
    onSubmit: (body: BattleConditionsBody) => void;
}) {
    const [selected, setSelected] = useState<ConditionKey | ''>(firstKey);

    const [rounds, setRounds] = useState('');

    const [levels, setLevels] = useState('1');

    const [saveOn, setSaveOn] = useState(false);

    const [saveAbility, setSaveAbility] = useState<AbilityKey>('constitution');

    const [saveDc, setSaveDc] = useState('12');

    const [sourceId, setSourceId] = useState(AUTO_SOURCE);

    const participantId = participant.basicInfo.id;

    const dc = toInt(saveDc);

    const roundsCount = toInt(rounds);

    const levelsCount = toInt(levels);

    const valid =
        selected !== '' &&
        (rounds === '' || inRange(roundsCount, CONDITION_LIMITS.rounds)) &&
        (selected !== 'exhaustion' || inRange(levelsCount, MAX_EXHAUSTION)) &&
        (!saveOn || inRange(dc, CONDITION_LIMITS.dc));

    const showSource = SOURCE_CONDITIONS.includes(selected) && hasSources;

    const apply = (e: FormEvent) => {
        e.preventDefault();

        if (!valid) return;

        onSubmit({
            action: 'apply',
            participantId,
            condition: selected,
            rounds: roundsCount,
            ...(selected === 'exhaustion' && { levels: levelsCount }),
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
        showSource,
        apply,
        remove,
    };
}
