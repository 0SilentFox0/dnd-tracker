'use client';

import { useEffect } from 'react';

import type { QuickAttackModel } from '@/lib/hooks/battle/attack/useQuickAttack';
import { useBattleSceneIntents } from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import type { usePlayerTurn } from '@/lib/hooks/battle/turn/usePlayerTurn';
import { canConsumeIntent } from '@/lib/utils/battle/flows';

interface MyTurnIntentsInput {
    heroId: string;
    attackReady: boolean;
    round: number;
    turnIndex: number;
    turn: ReturnType<typeof usePlayerTurn>;
    quick: QuickAttackModel;
    book: ReturnType<typeof useSpellBook>;
}

export function useMyTurnIntents({
    heroId,
    attackReady,
    round,
    turnIndex,
    turn,
    quick,
    book,
}: MyTurnIntentsInput) {
    const { intents } = useBattleSceneIntents();

    const {
        attack: attackIntent,
        clearAttack: clearAttackIntent,
        setAttackReady,
        spellBook: spellBookIntent,
        clearSpellBook,
    } = intents;

    const {
        phase,
        status: { actionUsed, attackUsed, attackLeft, skipped },
    } = turn;

    const { begin: beginQuick } = quick;

    useEffect(() => {
        setAttackReady(attackReady ? heroId : null);

        return () => setAttackReady(null);
    }, [attackReady, heroId, setAttackReady]);

    const { openSpell } = book.actions;

    useEffect(() => {
        if (spellBookIntent === null) return;

        if (phase !== 'acting') return;

        if (!actionUsed && !skipped)
            openSpell(spellBookIntent.level, spellBookIntent.spellId);

        clearSpellBook();
    }, [
        spellBookIntent,
        phase,
        actionUsed,
        skipped,
        openSpell,
        clearSpellBook,
    ]);

    useEffect(() => {
        if (attackIntent === null) return;

        if (
            canConsumeIntent(attackIntent, {
                heroId,
                round,
                turnIndex,
                phase,
                actionUsed: attackUsed,
                skipped,
                attackLeft,
            })
        )
            beginQuick(attackIntent.targetId, attackIntent.attackId);

        clearAttackIntent();
    }, [
        attackIntent,
        heroId,
        round,
        turnIndex,
        phase,
        attackUsed,
        attackLeft,
        skipped,
        beginQuick,
        clearAttackIntent,
    ]);
}
