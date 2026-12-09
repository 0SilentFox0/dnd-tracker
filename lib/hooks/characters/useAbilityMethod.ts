import { useCallback, useMemo, useState } from 'react';

import type { RollStep } from './useRollReveal';

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import {
    type AbilityMethod,
    type AbilityRoll,
    type AbilityScores,
    pointBuySpent,
    recommendedScores,
    rollAbilityArray,
    ROLLED_MAX,
    ROLLED_MIN,
    rolledScores,
    validateAbilityScores,
} from '@/lib/utils/characters/generate';

export interface UseAbilityMethodArgs {
    scores: AbilityScores;
    setScores: (next: Partial<AbilityScores>) => void;
    initialMethod?: AbilityMethod | null;
    method?: AbilityMethod | null;
    onMethodChange?: (method: AbilityMethod) => void;
    priority?: readonly AbilityKey[] | null;
    validate?: boolean;
    reveal?: { start: (steps: Array<RollStep<AbilityKey>>) => void };
    rollLocked?: boolean;
}

export interface AbilityMethodModel {
    method: AbilityMethod | null;
    setMethod: (method: AbilityMethod) => void;
    setScore: (key: AbilityKey, value: number) => void;
    rolls: AbilityRoll[] | null;
    roll: () => void;
    rollLocked: boolean;
    status: { valid: boolean; spent?: number };
}

export function useAbilityMethod({
    scores,
    setScores,
    initialMethod = null,
    method: controlled,
    onMethodChange,
    priority = null,
    validate = true,
    reveal,
    rollLocked = false,
}: UseAbilityMethodArgs): AbilityMethodModel {
    const [inner, setInner] = useState<AbilityMethod | null>(initialMethod);

    const [rolls, setRolls] = useState<AbilityRoll[] | null>(null);

    const method = controlled === undefined ? inner : controlled;

    const roll = useCallback(() => {
        if (rollLocked) return;

        const next = rollAbilityArray(Math.random);

        const assigned = rolledScores(next, priority ?? []);

        setRolls(next);
        setScores(assigned);
        reveal?.start(
            ABILITY_KEYS.map((key) => ({
                key,
                pool: () =>
                    ROLLED_MIN +
                    Math.floor(Math.random() * (ROLLED_MAX - ROLLED_MIN + 1)),
                final: assigned[key],
            }))
        );
    }, [priority, reveal, rollLocked, setScores]);

    const setMethod = useCallback(
        (next: AbilityMethod) => {
            setInner(next);
            onMethodChange?.(next);

            if (next === 'rolled') {
                if (!rollLocked) roll();
            }
            else if (next === 'pointBuy')
                setScores(
                    Object.fromEntries(
                        ABILITY_KEYS.map((k) => [k, 8])
                    ) as AbilityScores
                );
            else setScores(recommendedScores(priority ?? []));
        },
        [onMethodChange, priority, roll, rollLocked, setScores]
    );

    const setScore = useCallback(
        (key: AbilityKey, value: number) => {
            const holder =
                method === 'standard' || method === 'rolled'
                    ? ABILITY_KEYS.find((k) => k !== key && scores[k] === value)
                    : undefined;

            setScores({
                [key]: value,
                ...(holder && { [holder]: scores[key] }),
            });
        },
        [method, scores, setScores]
    );

    const status = useMemo(
        () => ({
            valid:
                !validate ||
                !method ||
                validateAbilityScores(scores, method),
            spent: method === 'pointBuy' ? pointBuySpent(scores) : undefined,
        }),
        [validate, method, scores]
    );

    return { method, setMethod, setScore, rolls, roll, rollLocked, status };
}
