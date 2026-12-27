import { API_ERRORS } from '@/lib/constants/api-errors';
import { joinLines, textRef } from '@/lib/i18n/translate/text-ref';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { nearestStandable } from '@/lib/utils/battle/grid/occupancy';
import { parseKey } from '@/lib/utils/battle/map-ops/scene-ops';
import { modeEnter } from '@/lib/utils/battle/modes/server';
import { hasHeroOf } from '@/lib/utils/battle/participant/presence/heroes-in-battle';
import {
    dropBattleFlag,
    isReserved,
} from '@/lib/utils/battle/participant/presence/reserve';
import { drainedAtStart } from '@/lib/utils/battle/spell/pay/build';
import { manaLeft } from '@/lib/utils/battle/spell/pay/mana';
import {
    BattleAccessError,
    BattleRuleError,
    dmEvent,
    type NewBattleEvent,
} from '@/lib/utils/battle/store';
import { calculateInitiative } from '@/lib/utils/battle/turn/initiative/initiative';
import { runJoinTriggers } from '@/lib/utils/battle/turn/round/join-triggers';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface RevealInput {
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    turnIndex: number;
    round: number;
    map: BattleMapConfig | null;
    rules: Ruleset;
    rng: Rng;
}

export interface RevealResult {
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    events: NewBattleEvent[];
    revealed: string[];
    missing: string[];
}

function insertAfterCurrent(
    order: BattleParticipant[],
    turnIndex: number,
    p: BattleParticipant
): BattleParticipant[] {
    let at = turnIndex + 1;

    while (order[at]?.battleData.revealPending) at++;

    return [...order.slice(0, at), p, ...order.slice(at)];
}

/** The initiative of those who joined, counted with everything that joining put on them */
const withInitiative = (
    order: BattleParticipant[],
    ids: ReadonlySet<string>,
    rules: Ruleset
): BattleParticipant[] =>
    order.map((p) =>
        ids.has(p.basicInfo.id)
            ? {
                  ...p,
                  abilities: {
                      ...p.abilities,
                      initiative: calculateInitiative(p, order, { rules }),
                  },
              }
            : p
    );

/** The DM's line about who came, then the tests they took on joining */
function revealEvents(
    round: number,
    joined: ReturnType<typeof runJoinTriggers>,
    revealed: BattleParticipant[]
): NewBattleEvent[] {
    const names = revealed.map((p) => p.basicInfo.name).join(', ');

    return [
        dmEvent(
            round,
            joined.messages.length > 0
                ? textRef('battleLog.dm.revealedWith', {
                      names,
                      rest: joinLines(joined.messages, '; '),
                  })
                : textRef('battleLog.dm.revealed', { names }),
            revealed.map((p) => ({
                participantId: p.basicInfo.id,
                participantName: p.basicInfo.name,
            }))
        ),
        ...(joined.joinTests.lines.length > 0
            ? [dmEvent(round, joined.joinTests.lines, joined.joinTests.targets)]
            : []),
    ];
}

export function revealReserve(
    input: RevealInput,
    ids: string[],
    opts: { strict: boolean }
): RevealResult {
    let order = input.participants;

    let pending = input.pending;

    const revealed: BattleParticipant[] = [];

    const missing: string[] = [];

    for (const id of ids) {
        const found = pending.find(
            (p) => p.basicInfo.id === id && isReserved(p)
        );

        if (!found) {
            if (opts.strict)
                throw new BattleAccessError(
                    404,
                    API_ERRORS.BATTLE_RESERVE_NOT_FOUND
                );

            missing.push(id);
            continue;
        }

        if (hasHeroOf(order, found)) {
            if (opts.strict)
                throw new BattleRuleError(
                    'action_rejected',
                    API_ERRORS.BATTLE_HERO_ALREADY_IN
                );

            missing.push(id);
            continue;
        }

        pending = pending.filter((p) => p !== found);

        const clean = dropBattleFlag(found, 'reserved');

        const entering = modeEnter(input.map, {
            ...clean,
            battleData: { ...clean.battleData, revealPending: true },
        });

        order = insertAfterCurrent(order, input.turnIndex, entering);
        revealed.push(entering);
    }

    if (revealed.length === 0)
        return {
            participants: order,
            pending,
            events: [],
            revealed: [],
            missing,
        };

    const idSet = new Set(revealed.map((p) => p.basicInfo.id));

    // an aura that raises the maximum of an empty reserve must not fill it
    const empty = new Set(
        revealed
            .filter((p) => !manaLeft(p)?.current)
            .map((p) => p.basicInfo.id)
    );

    const joined = runJoinTriggers(
        applyBakedAuras(order, idSet).map((p) =>
            empty.has(p.basicInfo.id) ? drainedAtStart(p) : p
        ),
        {
            round: input.round,
            rng: input.rng,
            map: input.map,
            rules: input.rules,
        },
        [...idSet]
    );

    const participants = withInitiative(
        joined.participants,
        idSet,
        input.rules
    );

    return {
        participants,
        pending,
        revealed: [...idSet],
        missing,
        events: revealEvents(input.round, joined, revealed),
    };
}

export function placeAtCells(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    ids: string[],
    cells: string[]
): BattleParticipant[] {
    if (cells.length === 0) return participants;

    let out = participants;

    ids.forEach((id, i) => {
        const mover = out.find((p) => p.basicInfo.id === id);

        if (!mover) return;

        const spot = nearestStandable(
            map,
            out,
            mover,
            parseKey(cells[i % cells.length])
        );

        if (!spot) return;

        out = out.map((p) =>
            p === mover
                ? { ...p, battleData: { ...p.battleData, position: spot } }
                : p
        );
    });

    return out;
}
