'use client';

import { useCallback, useState } from 'react';

import type {
    BattleSceneIntents,
    SpellBookIntent,
} from '@/lib/hooks/battle/types';
import { type AttackIntent, isIntentStale } from '@/lib/utils/battle/flows';
import type { MapAim, MapPick } from '@/lib/utils/battle/interaction';
import type { BattleScene } from '@/types/api';

interface SceneIntentsInput {
    battle: BattleScene | null | undefined;
    /** The participant whose turn it is, in the view of this user */
    currentId: string | undefined;
    /** The player view of the DM acts for nobody: it drops every intent */
    playerView: boolean;
}

/** What the user is about to do on the scene: attack, cast, aim or pick on the map */
export function useSceneIntents({
    battle,
    currentId,
    playerView,
}: SceneIntentsInput): BattleSceneIntents {
    const [attack, setAttack] = useState<AttackIntent | null>(null);

    const clearAttack = useCallback(() => setAttack(null), []);

    const [spellBook, setSpellBook] = useState<SpellBookIntent | null>(null);

    const clearSpellBook = useCallback(() => setSpellBook(null), []);

    const [mapAim, setMapAim] = useState<MapAim | null>(null);

    const [mapPick, setMapPick] = useState<MapPick | null>(null);

    const [attackReadyId, setAttackReady] = useState<string | null>(null);

    if (
        playerView &&
        (attack || spellBook !== null || mapAim || mapPick || attackReadyId)
    ) {
        setAttack(null);
        setSpellBook(null);
        setMapAim(null);
        setMapPick(null);
        setAttackReady(null);
    }

    if (
        attack &&
        battle &&
        isIntentStale(attack, {
            round: battle.currentRound,
            turnIndex: battle.currentTurnIndex,
        })
    )
        setAttack(null);

    return {
        attack,
        requestAttack: setAttack,
        clearAttack,
        spellBook,
        requestSpellBook: setSpellBook,
        clearSpellBook,
        mapAim,
        setMapAim,
        mapPick,
        setMapPick,
        attackReady: !!attackReadyId && attackReadyId === currentId,
        setAttackReady,
    };
}
