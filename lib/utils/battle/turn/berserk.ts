import { AttackType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    isActive,
    isTargetable,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import { processAttack } from '@/lib/utils/battle/attack';
import { getDisabledAttackKinds } from '@/lib/utils/battle/attack/disabled-attacks';
import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import { attackDamageParts } from '@/lib/utils/battle/damage/attack-parts';
import { meleeReachCells } from '@/lib/utils/battle/grid/attack-reach';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { coverBetween } from '@/lib/utils/battle/grid/line-of-fire';
import {
    isOnMap,
    participantDistance,
} from '@/lib/utils/battle/grid/occupancy';
import { logFields, withPrefix } from '@/lib/utils/battle/log/lines';
import { endTurnCleanup } from '@/lib/utils/battle/turn/end-turn-cleanup';
import { pickOne, rollDiceList, rollDie } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export function berserkBonusOf(p: BattleParticipant): number | undefined {
    return p.battleData.activeEffects
        .flatMap((e) =>
            e.effects.filter((d) => d.type === 'berserk').map((d) => d.value)
        )
        .at(0);
}

interface BerserkTurnParams {
    participants: BattleParticipant[];
    restrictedBy: BattleParticipant;
    participantId: string;
    bonusPercent: number;
    round: number;
    battleId: string;
    actionIndex: number;
    rng: () => number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
    pick?: 'nearest' | 'randomInReach';
}

function note(
    p: BattleParticipant,
    params: BerserkTurnParams,
    text: LogLine | LogLine[]
): BattleAction {
    return {
        id: `berserk-${p.basicInfo.id}-${params.round}-${params.actionIndex}`,
        battleId: params.battleId,
        round: params.round,
        actionIndex: params.actionIndex,
        timestamp: new Date(),
        actorId: p.basicInfo.id,
        actorName: p.basicInfo.name,
        actorSide: p.basicInfo.side,
        actionType: 'ability',
        targets: [],
        actionDetails: {},
        ...logFields(text),
        hpChanges: [],
        isCancelled: false,
    };
}

function finishTurn(
    participants: BattleParticipant[],
    actions: BattleAction[],
    params: BerserkTurnParams
) {
    const id = params.participantId;

    const ended = runAbilities(
        participants,
        { type: 'turnEnd', actorId: id },
        {
            round: params.round,
            rng: params.rng,
            map: params.map,
            rules: params.rules,
        }
    );

    const order = updateParticipant(ended.participants, id, (p) =>
        endTurnCleanup(p, {
            participants: ended.participants,
            rules: params.rules,
            rng: params.rng,
            round: params.round,
        })
    );

    const turnEnd =
        ended.messages.length > 0
            ? [
                  {
                      ...note(
                          findParticipant(order, id) as BattleParticipant,
                          {
                              ...params,
                              actionIndex: params.actionIndex + actions.length,
                          },
                          [
                              textRef('battleLog.triggers.turnEnd'),
                              ...ended.messages,
                          ]
                      ),
                  },
              ]
            : [];

    return { participants: order, actions: [...actions, ...turnEnd] };
}

function nearestVictim(
    berserker: BattleParticipant,
    victims: BattleParticipant[],
    params: BerserkTurnParams
): BattleParticipant {
    const grid = gridOf(params.map);

    const placed = !!params.map && !!berserker.battleData.position;

    const distance = (p: BattleParticipant) =>
        placed && isOnMap(p)
            ? participantDistance(berserker, p, grid)
            : Infinity;

    const best = Math.min(...victims.map(distance));

    return pickOne(
        victims.filter((p) => distance(p) === best),
        params.rng
    );
}

function inReach(
    attacker: BattleParticipant,
    attack: BattleAttack,
    victims: BattleParticipant[],
    params: BerserkTurnParams
): BattleParticipant[] {
    if (!params.map || !attacker.battleData.position) return victims;

    const grid = gridOf(params.map);

    const reach = meleeReachCells(attacker, attack, params.rules);

    return victims.filter(
        (p) => isOnMap(p) && participantDistance(attacker, p, grid) <= reach
    );
}

export function runBerserkTurn(params: BerserkTurnParams): {
    participants: BattleParticipant[];
    actions: BattleAction[];
} {
    const { participants, participantId, rng } = params;

    const berserker = findParticipant(participants, participantId);

    if (!berserker || !isActive(berserker))
        return { participants, actions: [] };

    const disabled = getDisabledAttackKinds(params.restrictedBy);

    const attackDisabled = (kind: string) =>
        kind === AttackType.RANGED ? disabled.ranged : disabled.melee;

    const forced = params.pick === 'randomInReach';

    const cannotAct = !forced && berserker.actionFlags.hasUsedAction;

    const allVictims = participants.filter(
        (p) => p.basicInfo.id !== participantId && isTargetable(p)
    );

    const mainHand = berserker.battleData.attacks.filter(
        (a) => a.hand !== 'off'
    );

    const picked = forced
        ? mainHand.find((a) => a.type === AttackType.MELEE)
        : mainHand[0];

    const attack = picked && effectiveAttack(berserker, picked);

    const victims =
        forced && attack
            ? inReach(berserker, attack, allVictims, params)
            : allVictims;

    if (
        cannotAct ||
        victims.length === 0 ||
        !attack ||
        attackDisabled(attack.type)
    ) {
        const reason = textRef(
            cannotAct
                ? 'battleLog.berserk.losesAction'
                : 'battleLog.berserk.noTarget'
        );

        if (forced)
            return finishTurn(
                participants,
                [
                    note(
                        berserker,
                        params,
                        textRef('battleLog.forced.noTarget', {
                            name: berserker.basicInfo.name,
                        })
                    ),
                ],
                params
            );

        return finishTurn(
            participants,
            [
                note(
                    berserker,
                    params,
                    textRef('battleLog.berserk.line', {
                        name: berserker.basicInfo.name,
                        reason,
                    })
                ),
            ],
            params
        );
    }

    const target = forced
        ? pickOne(victims, rng)
        : nearestVictim(berserker, victims, params);

    const result = processAttack({
        attacker: berserker,
        target,
        attack,
        d20Roll: rollDie(ruleSystemOf(params.rules).combat.dice, rng),
        damageRolls: rollDiceList(
            attackDamageParts(berserker, attack, params.rules).formula,
            rng
        ),
        allParticipants: participants,
        currentRound: params.round,
        battleId: params.battleId,
        bonusPercent: params.bonusPercent,
        bonusLabel: textRef('battleLog.damage.steps.berserk'),
        rng,
        map: params.map,
        coverAc: coverBetween(params.map, berserker, target) || undefined,
        rules: params.rules,
        serverRolled: { d20: true },
    });

    const updated = new Map(
        (result.allParticipantsUpdated ?? []).map((p) => [p.basicInfo.id, p])
    );

    return finishTurn(
        participants.map((p) => updated.get(p.basicInfo.id) ?? p),
        [
            {
                ...withPrefix(
                    result.battleAction,
                    textRef(
                        forced
                            ? 'battleLog.forced.prefix'
                            : 'battleLog.berserk.prefix'
                    )
                ),
                actionIndex: params.actionIndex,
            },
        ],
        params
    );
}
