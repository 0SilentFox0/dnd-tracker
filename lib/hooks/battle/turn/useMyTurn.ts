'use client';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { useAttackWizard } from '@/lib/hooks/battle/attack/useAttackWizard';
import { useQuickAttack } from '@/lib/hooks/battle/attack/useQuickAttack';
import { useAuraZones } from '@/lib/hooks/battle/scene/useAuraZones';
import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/useBattleScene';
import { useKnownSpells } from '@/lib/hooks/battle/spells/useBattleSpellLibrary';
import {
    useBonusSpells,
    useSpellBook,
} from '@/lib/hooks/battle/spells/useSpellBook';
import { useAutoEndTurnSetting } from '@/lib/hooks/battle/turn/useAutoEndTurnSetting';
import { useMyTurnDialogs } from '@/lib/hooks/battle/turn/useMyTurnDialogs';
import { useMyTurnIntents } from '@/lib/hooks/battle/turn/useMyTurnIntents';
import { usePlayerTurn } from '@/lib/hooks/battle/turn/usePlayerTurn';
import { canOffHandAttack } from '@/lib/utils/battle/attack/off-hand';
import { turnAllowsAttack } from '@/lib/utils/battle/flows';
import { movableZonesOf } from '@/lib/utils/battle/spell/movable-zones';
import { canCastAnySpell, usableAbilities } from '@/lib/utils/battle/view';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export function useMyTurn(hero: BattleParticipant, systemRoll: boolean) {
    const { battle } = useBattleSceneData();

    const { actionEconomy, tested, serverJudged } = useBattleRules();

    const turn = usePlayerTurn(hero, useBonusSpells(hero));

    const attack = useAttackWizard(hero, turn.actions.afterAction, {
        systemInput: serverJudged && systemRoll,
    });

    const book = useSpellBook(hero, { onDone: turn.actions.afterAction });

    const zone = useAuraZones(hero);

    const { autoEnd, setAutoEnd } = useAutoEndTurnSetting();

    const { currentRound: round, currentTurnIndex: turnIndex } = battle;

    const bonusAbilities = usableAbilities(hero, 'bonusAction', round);

    const actionAbilities = usableAbilities(hero, 'action', round);

    const hasGear =
        actionEconomy.bonusAction &&
        hero.basicInfo.sourceType === ParticipantSourceType.CHARACTER;

    const knownSpells = useKnownSpells(hero);

    const hasMagic =
        (!tested &&
            (ruleSystemOf(battle.rules).magic.resource?.hasAvailable(hero) ??
                false)) ||
        (knownSpells.length > 0
            ? canCastAnySpell(hero, knownSpells)
            : (hero.spellcasting?.knownSpells.length ?? 0) > 0);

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

    useMyTurnIntents({
        heroId,
        attackReady,
        round,
        turnIndex,
        turn,
        quick,
        book,
    });

    const { dialogs, run } = useMyTurnDialogs();

    return {
        turn,
        attack,
        book,
        quick,
        zone,
        autoEnd: { value: autoEnd, set: setAutoEnd },
        hasMagic,
        hasGear,
        dockBonusAvailable:
            turn.status.bonusAvailable &&
            (bonusAbilities.length > 0 ||
                canOffHandAttack(hero, battle.rules) ||
                movableZonesOf(battle.map, heroId, 'bonusAction').length > 0 ||
                hasGear ||
                turn.status.bonusSpellReady),
        bonusAvailable:
            bonusAbilities.length > 0 ||
            canOffHandAttack(hero, battle.rules) ||
            movableZonesOf(battle.map, heroId, 'bonusAction').length > 0,
        abilityAvailable:
            actionAbilities.length > 0 ||
            movableZonesOf(battle.map, heroId, 'action').length > 0,
        dialogs,
        run,
    };
}
