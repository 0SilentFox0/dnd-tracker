'use client';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { useAttackWizard } from '@/lib/hooks/battle/attack/useAttackWizard';
import { useQuickAttack } from '@/lib/hooks/battle/attack/useQuickAttack';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useAuraZones } from '@/lib/hooks/battle/scene/useAuraZones';
import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import { useKnownSpells } from '@/lib/hooks/battle/spells/useBattleSpellLibrary';
import {
    useBonusSpells,
    useSpellBook,
} from '@/lib/hooks/battle/spells/useSpellBook';
import { useAutoEndTurnSetting } from '@/lib/hooks/battle/turn/useAutoEndTurnSetting';
import { useExclusiveTurnFlows } from '@/lib/hooks/battle/turn/useExclusiveTurnFlows';
import { useMyTurnDialogs } from '@/lib/hooks/battle/turn/useMyTurnDialogs';
import { useMyTurnIntents } from '@/lib/hooks/battle/turn/useMyTurnIntents';
import { usePlayerTurn } from '@/lib/hooks/battle/turn/usePlayerTurn';
import { canSecondaryAttack } from '@/lib/utils/battle/attack/secondary-attack';
import { turnAllowsAttack } from '@/lib/utils/battle/flows';
import { hasFreeReady } from '@/lib/utils/battle/participant/ability-block';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { movableZonesOf } from '@/lib/utils/battle/spell/zones/movable-zones';
import { canCastAnySpell, usableAbilities } from '@/lib/utils/battle/view';
import type { BattleParticipant } from '@/types/battle';

export function useMyTurn(hero: BattleParticipant, systemRoll: boolean) {
    const { battle } = useBattleSceneData();

    const { actionEconomy, tested, serverJudged } = useBattleRules();

    const knownSpells = useKnownSpells(hero);

    const turn = usePlayerTurn(hero, useBonusSpells(hero), knownSpells);

    const attack = useAttackWizard(hero, turn.actions.afterAction, {
        systemInput: serverJudged && systemRoll,
    });

    const book = useSpellBook(hero, { onDone: turn.actions.afterAction });

    const zone = useAuraZones(hero);

    const { autoEnd, setAutoEnd } = useAutoEndTurnSetting();

    const { currentRound: round, currentTurnIndex: turnIndex } = battle;

    const bonusAbilities = usableAbilities(hero, 'bonusAction', round);

    const actionAbilities = usableAbilities(hero, 'action', round);

    const freeBonus = hasFreeReady(hero, bonusAbilities, round, battle.rules);

    const hasGear =
        actionEconomy.bonusAction &&
        hero.basicInfo.sourceType === ParticipantSourceType.CHARACTER;

    const bonusAvailable =
        bonusAbilities.length > 0 ||
        canSecondaryAttack(hero, battle.rules) ||
        movableZonesOf(battle.map, hero.basicInfo.id, 'bonusAction').length > 0;

    const hasMagic =
        (!tested &&
            (castResourceOf(battle.rules, hero, null)?.hasAvailable(hero) ??
                false)) ||
        (knownSpells.length > 0
            ? canCastAnySpell(hero, knownSpells, battle.rules)
            : (hero.spellcasting?.knownSpells.length ?? 0) > 0);

    const {
        phase,
        status: { attackUsed, attackLeft, skipped },
    } = turn;

    const heroId = hero.basicInfo.id;

    const attackReady = turnAllowsAttack({
        phase,
        actionUsed: attackUsed,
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

    const { channel, bonus, ability, core, gear } = dialogs;

    useExclusiveTurnFlows({
        spell: { open: book.state.step !== 'closed', close: book.actions.close },
        attack: {
            open:
                attack.state.step !== 'closed' && attack.state.step !== 'result',
            close: attack.actions.close,
        },
        quick: { open: !!quick.open, close: quick.actions.close },
        channel: { open: channel.open, close: () => channel.set(false) },
        bonus: { open: bonus.open, close: () => bonus.set(false) },
        ability: { open: ability.open, close: () => ability.set(false) },
        core: { open: core.open, close: () => core.set(false) },
        gear: { open: gear.open, close: () => gear.set(false) },
    });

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
            freeBonus ||
            (turn.status.bonusAvailable &&
                (bonusAvailable || hasGear || turn.status.bonusSpellReady)),
        freeAbility: hasFreeReady(hero, actionAbilities, round, battle.rules),
        freeBonus,
        bonusAvailable,
        abilityAvailable:
            actionAbilities.length > 0 ||
            movableZonesOf(battle.map, heroId, 'action').length > 0,
        dialogs,
        run,
    };
}
