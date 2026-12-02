'use client';

import { useEffect, useState } from 'react';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { useAttackWizard } from '@/lib/hooks/battle/attack/useAttackWizard';
import { useQuickAttack } from '@/lib/hooks/battle/attack/useQuickAttack';
import { useAuraZones } from '@/lib/hooks/battle/scene/useAuraZones';
import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import {
    useBattleSceneData,
    useBattleSceneIntents,
} from '@/lib/hooks/battle/scene/useBattleScene';
import {
    useBonusSpells,
    useSpellBook,
} from '@/lib/hooks/battle/spells/useSpellBook';
import { useAutoEndTurnSetting } from '@/lib/hooks/battle/turn/useAutoEndTurnSetting';
import { usePlayerTurn } from '@/lib/hooks/battle/turn/usePlayerTurn';
import { canOffHandAttack } from '@/lib/utils/battle/attack/off-hand';
import { canConsumeIntent, turnAllowsAttack } from '@/lib/utils/battle/flows';
import { usableAbilities } from '@/lib/utils/battle/view';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export function useMyTurn(hero: BattleParticipant, systemRoll: boolean) {
    const { battle } = useBattleSceneData();

    const { intents } = useBattleSceneIntents();

    const { actionEconomy, tested, serverJudged } = useBattleRules();

    const {
        attack: attackIntent,
        clearAttack: clearAttackIntent,
        setAttackReady,
        spellBook: spellBookIntent,
        clearSpellBook,
    } = intents;

    const turn = usePlayerTurn(hero, useBonusSpells(hero));

    const attack = useAttackWizard(hero, turn.actions.afterAction, {
        systemInput: serverJudged && systemRoll,
    });

    const book = useSpellBook(hero, { onDone: turn.actions.afterAction });

    const zone = useAuraZones(hero);

    const [channelOpen, setChannelOpen] = useState(false);

    const [bonusOpen, setBonusOpen] = useState(false);

    const [abilityOpen, setAbilityOpen] = useState(false);

    const [coreOpen, setCoreOpen] = useState(false);

    const [gearOpen, setGearOpen] = useState(false);

    const [actionsOpen, setActionsOpen] = useState(false);

    const { autoEnd, setAutoEnd } = useAutoEndTurnSetting();

    const { currentRound: round, currentTurnIndex: turnIndex } = battle;

    const bonusAbilities = usableAbilities(hero, 'bonusAction', round);

    const actionAbilities = usableAbilities(hero, 'action', round);

    const hasGear =
        actionEconomy.bonusAction &&
        hero.basicInfo.sourceType === ParticipantSourceType.CHARACTER;

    const hasMagic =
        (!tested &&
            (ruleSystemOf(battle.rules).magic.resource?.hasAvailable(hero) ??
                false)) ||
        (hero.spellcasting?.knownSpells.length ?? 0) > 0;

    const {
        phase,
        status: { actionUsed, attackLeft, skipped },
    } = turn;

    const heroId = hero.basicInfo.id;

    const attackReady = turnAllowsAttack({
        phase,
        actionUsed,
        skipped,
        attackLeft,
    });

    const quick = useQuickAttack(attack, hero, attackReady);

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
                actionUsed,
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
        actionUsed,
        attackLeft,
        skipped,
        beginQuick,
        clearAttackIntent,
    ]);

    const run = (open: () => void) => {
        setActionsOpen(false);

        open();
    };

    return {
        turn,
        attack,
        book,
        quick,
        zone,
        autoEnd: { value: autoEnd, set: setAutoEnd },
        hasMagic,
        hasGear,
        bonusAvailable:
            bonusAbilities.length > 0 || canOffHandAttack(hero, battle.rules),
        abilityAvailable: actionAbilities.length > 0,
        dialogs: {
            channel: { open: channelOpen, set: setChannelOpen },
            bonus: { open: bonusOpen, set: setBonusOpen },
            ability: { open: abilityOpen, set: setAbilityOpen },
            core: { open: coreOpen, set: setCoreOpen },
            gear: { open: gearOpen, set: setGearOpen },
            actions: { open: actionsOpen, set: setActionsOpen },
        },
        run,
    };
}
