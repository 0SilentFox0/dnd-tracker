import { useSyncExternalStore } from 'react';

const NONE: string[] = [];

const byBattle = new Map<string, string[]>();

const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

const subscribe = (l: () => void) => {
    listeners.add(l);

    return () => listeners.delete(l);
};

export const postponePlanItem = (battleId: string, itemId: string) => {
    byBattle.set(battleId, [...(byBattle.get(battleId) ?? NONE), itemId]);
    emit();
};

export const reopenPlanItems = (battleId: string) => {
    byBattle.delete(battleId);
    emit();
};

export const usePostponedPlanItems = (battleId: string): string[] =>
    useSyncExternalStore(
        subscribe,
        () => byBattle.get(battleId) ?? NONE,
        () => NONE
    );
