import { buildCampaignContextForStart } from './start-build-context';
import { scaleEnemiesForFairBattle } from './start-fair-scaling';
import {
    applyStartPositions,
    type StartPlacementSlot,
} from './start-positions';
import { isReservedSlot, partitionReserve } from './start-reserve';

import {
    ParticipantSide,
    ParticipantSourceType,
    type ParticipantSourceTypeValue,
    SYSTEM_ACTOR,
} from '@/lib/constants/battle';
import { ACTIVE_CHARACTER } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { assertJoinGuards } from '@/lib/server/battles/record/participant-sources';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { encounterBudgetOf } from '@/lib/utils/battle/balance/xp-budget';
import { logFields } from '@/lib/utils/battle/log/lines';
import { modeEnter } from '@/lib/utils/battle/modes/server';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant';
import { instancesAbove } from '@/lib/utils/battle/participant/presence/setup-instances';
import { drainedAtStart } from '@/lib/utils/battle/spell/pay/build';
import {
    calculateInitiative,
    sortByInitiative,
} from '@/lib/utils/battle/turn/initiative/initiative';
import { runJoinTriggers } from '@/lib/utils/battle/turn/round/join-triggers';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import { type Ruleset } from '@/lib/utils/rules';
import type {
    BattleParticipant,
    BattlePreparationParticipant,
} from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

type SetupParticipant = {
    id: string;
    type: ParticipantSourceTypeValue;
    side: ParticipantSide;
    quantity?: number;
    reserved?: number;
};

async function loadSetupRows(
    campaignId: string,
    participants: SetupParticipant[]
) {
    const { charIds, unitIds } = participants.reduce(
        (acc, p) => {
            if (p.type === ParticipantSourceType.CHARACTER)
                acc.charIds.push(p.id);
            else acc.unitIds.push(p.id);

            return acc;
        },
        { charIds: [] as string[], unitIds: [] as string[] }
    );

    const [characters, units] = await Promise.all([
        charIds.length > 0
            ? prisma.character.findMany({
                  where: {
                      id: { in: charIds },
                      campaignId,
                      ...ACTIVE_CHARACTER,
                  },
                  include: {
                      inventory: true,
                  },
              })
            : [],
        unitIds.length > 0
            ? prisma.unit.findMany({
                  where: { id: { in: unitIds }, campaignId },
              })
            : [],
    ]);

    return { characters, units };
}

type SetupRows = Awaited<ReturnType<typeof loadSetupRows>>;

type ParticipantSlot =
    | {
          type: typeof ParticipantSourceType.CHARACTER;
          character: SetupRows['characters'][number];
          side: ParticipantSide;
          reserved: boolean;
      }
    | {
          type: typeof ParticipantSourceType.UNIT;
          unit: SetupRows['units'][number];
          side: ParticipantSide;
          instanceNumber: number;
          reserved: boolean;
      };

function buildSlots(
    participants: SetupParticipant[],
    characterMap: Map<string, SetupRows['characters'][number]>,
    unitMap: Map<string, SetupRows['units'][number]>
) {
    const slots: ParticipantSlot[] = [];

    const above = instancesAbove(participants);

    for (const [row, participant] of participants.entries()) {
        if (participant.type === ParticipantSourceType.CHARACTER) {
            const character = characterMap.get(participant.id);

            // a hero listed twice joins once, on the side of the first row
            if (character && above[row] === 0) {
                slots.push({
                    type: ParticipantSourceType.CHARACTER,
                    character,
                    side: participant.side,
                    reserved: isReservedSlot(participant, 0),
                });
            }
        } else if (participant.type === ParticipantSourceType.UNIT) {
            const unit = unitMap.get(participant.id);

            if (unit) {
                const quantity = participant.quantity || 1;

                for (let i = 0; i < quantity; i++) {
                    slots.push({
                        type: ParticipantSourceType.UNIT,
                        unit,
                        side: participant.side,
                        instanceNumber: above[row] + i + 1,
                        reserved: isReservedSlot(participant, i),
                    });
                }
            }
        }
    }

    return slots;
}

export async function buildStartOrder(
    battleId: string,
    campaignId: string,
    setup: BattlePreparationParticipant[],
    map: BattleMapConfig | null,
    rules: Ruleset
): Promise<{
    order: BattleParticipant[];
    reserve: BattleParticipant[];
    triggerLogEntries: BattleAction[];
    heroesRead?: { id: string; updatedAt: Date }[];
}> {
    const participantsRaw = setup as Array<{
        id: string;
        type: ParticipantSourceTypeValue;
        side: string;
        quantity?: number;
        reserved?: number;
    }>;

    const participants = participantsRaw.map((p) => ({
        ...p,
        side: (p.side === ParticipantSide.ALLY
            ? ParticipantSide.ALLY
            : ParticipantSide.ENEMY) as ParticipantSide,
    }));

    const { characters, units } = await loadSetupRows(campaignId, participants);

    await assertJoinGuards(campaignId, characters);

    const characterMap = new Map(characters.map((c) => [c.id, c]));

    const unitMap = new Map(units.map((u) => [u.id, u]));

    const { campaignContext, racesById } = await buildCampaignContextForStart(
        campaignId,
        characters,
        units
    );

    const slots = buildSlots(participants, characterMap, unitMap);

    const builtRaw = await Promise.all(
        slots.map((slot) =>
            slot.type === ParticipantSourceType.CHARACTER
                ? createBattleParticipantFromCharacter(
                      slot.character,
                      battleId,
                      slot.side,
                      undefined,
                      campaignContext
                  )
                : createBattleParticipantFromUnit(
                      slot.unit,
                      battleId,
                      slot.side,
                      slot.instanceNumber,
                      racesById,
                      rules
                  )
        )
    );

    const built = encounterBudgetOf(rules)
        ? builtRaw
        : await scaleEnemiesForFairBattle(
              campaignId,
              slots,
              builtRaw,
              campaignContext,
              rules
          );

    const placed = applyStartPositions(
        map,
        setup,
        slots.map(
            (s): StartPlacementSlot =>
                s.type === ParticipantSourceType.CHARACTER
                    ? { type: s.type, id: s.character.id, reserved: s.reserved }
                    : {
                          type: s.type,
                          id: s.unit.id,
                          instanceNumber: s.instanceNumber,
                          reserved: s.reserved,
                      }
        ),
        built
    );

    const { field, reserve } = partitionReserve(slots, placed);

    // after the auras, or their bonus of mana would be full in a battle that starts empty
    const initiativeOrder = applyBakedAuras(
        field,
        new Set(field.map((p) => p.basicInfo.id))
    ).map(drainedAtStart);

    const sortedInitiativeOrder = applyStartOfBattleAndSort(
        initiativeOrder,
        battleId,
        map,
        rules
    );

    return {
        order: sortedInitiativeOrder.order,
        reserve: reserve.map(drainedAtStart),
        triggerLogEntries: sortedInitiativeOrder.triggerLogEntries,
        heroesRead: characters.map(({ id, updatedAt }) => ({ id, updatedAt })),
    };
}

function applyStartOfBattleAndSort(
    initiativeOrder: BattleParticipant[],
    battleId: string,
    map: BattleMapConfig | null,
    rules: Ruleset
): { order: BattleParticipant[]; triggerLogEntries: BattleAction[] } {
    const ctx = { round: 1, rng: Math.random, map, rules };

    const battleStart = runJoinTriggers(
        // sleeping maze enemies do not trigger at start
        initiativeOrder.map((p) => modeEnter(map, p)),
        ctx
    );

    const roundStart = runAbilities(
        battleStart.participants,
        { type: 'roundStart' },
        ctx
    );

    const afterStartOfRound = roundStart.participants;

    const allTriggerMessages = [
        ...battleStart.messages,
        ...roundStart.messages,
    ];

    const withCalculatedInitiative = afterStartOfRound.map((participant) => {
        const calculatedInitiative = calculateInitiative(
            participant,
            afterStartOfRound,
            { rules }
        );

        return {
            ...participant,
            abilities: {
                ...participant.abilities,
                initiative: calculatedInitiative,
            },
        };
    });

    const firstTurn = fireFirstTurnMechanics(
        sortByInitiative(withCalculatedInitiative, rules),
        ctx
    );

    const order = firstTurn.participants;

    const triggerLogEntries: BattleAction[] = [];

    const entry = (
        tag: string,
        lines: LogLine[],
        targets: BattleAction['targets']
    ): BattleAction => ({
        id: `${tag}-${Date.now()}`,
        battleId,
        round: 1,
        actionIndex: triggerLogEntries.length,
        timestamp: new Date(),
        ...SYSTEM_ACTOR,
        actionType: 'ability',
        targets,
        actionDetails: { triggeredAbilities: [] },
        ...logFields(lines),
        hpChanges: [],
        isCancelled: false,
        stateBefore: undefined,
    });

    if (allTriggerMessages.length > 0)
        triggerLogEntries.push(
            entry(
                'triggers-start',
                [
                    textRef('battleLog.triggers.battleStart'),
                    ...allTriggerMessages,
                ],
                []
            )
        );

    if (battleStart.joinTests.lines.length > 0)
        triggerLogEntries.push(
            entry(
                'join-tests-start',
                battleStart.joinTests.lines,
                battleStart.joinTests.targets
            )
        );

    if (firstTurn.messages.length > 0)
        triggerLogEntries.push(
            entry(
                'triggers-turn',
                [
                    textRef('battleLog.triggers.turnStart'),
                    ...firstTurn.messages,
                ],
                []
            )
        );

    return { order, triggerLogEntries };
}
