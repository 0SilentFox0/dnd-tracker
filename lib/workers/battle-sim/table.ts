// One battle of the simulator: the production actions on a table kept in memory
import type { Spell } from '@prisma/client';

import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import { critPendingOf } from '@/lib/utils/battle/crit-choice/pending';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { settleCheckPause } from '@/lib/utils/battle/pipeline/run-battle-mutation/check-pause';
import { settlePhase } from '@/lib/utils/battle/pipeline/run-battle-mutation/settle';
import { reactionPendingOf } from '@/lib/utils/battle/reaction/pending';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import {
    chooseMove,
    hp,
    isStanding,
    withoutAbilities,
} from '@/lib/utils/battle/simulation/tactics';
import type { MoveKind, SimBattle, SimSide } from '@/lib/utils/battle/simulation/types';
import { battleActionToEvent } from '@/lib/utils/battle/store';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { openBattle } from '@/lib/utils/battle/turn/start/open-battle';
import { passLostFirstTurn } from '@/lib/utils/battle/turn/start/pass-lost-first-turn';
import { checkVictoryConditions } from '@/lib/utils/battle/turn/victory/victory';
import { mulberry32 } from '@/lib/utils/common/rng';
import { actionsOf, type Mutate } from '@/lib/workers/battle-sim/actions';
import type { BattleParticipant } from '@/types/battle';

const CLOCK = 1_700_000_000_000;

/** Cuts an endless loop only: twice what a full turn of every fighter in every round takes */
export const iterationLimit = (fighters: number) =>
    2 * fighters * SIM_LIMITS.rounds * (SIM_LIMITS.turnSteps + 1);

/** Answers can open a further window, never this many in a row */
const WINDOW_CHAIN = 20;

export class Table {
    ctx: BattleMutationContext;

    /** Windows nothing could answer: the action behind each is lost */
    dropped = 0;

    constructor(side: SimSide, campaignId: string) {
        this.ctx = {
            scene: {
                id: 'sim',
                campaignId,
                status: BattleStatus.PREPARED,
                round: 1,
                turnIndex: 0,
                version: 0,
                eventSeq: 0,
                pendingChoice: null,
                startedAt: null,
                completedAt: null,
            },
            meta: {
                name: 'sim',
                description: null,
                setup: [],
                friendlyFire: false,
                rules: side.rules,
                critChoiceByDm: false,
                map: null,
                createdAt: new Date(CLOCK),
            },
            participants: structuredClone(side.fighters),
            pending: [],
            userId: 'sim',
            isDM: true,
        };
    }

    of(id: string): BattleParticipant {
        return this.ctx.participants.find(
            (p) => p.basicInfo.id === id
        ) as BattleParticipant;
    }

    get current(): BattleParticipant {
        return this.ctx.participants[this.ctx.scene.turnIndex];
    }

    /** False when the rules refuse; any other error ends the run */
    async apply(mutate: Mutate): Promise<boolean> {
        const loaded = this.ctx;

        try {
            const settled = settleCheckPause(
                loaded,
                await mutate(loaded),
                Math.random
            );

            const out = settlePhase({
                loaded,
                withPlan: settled,
                isDryRun: false,
                rng: Math.random,
                skipGrantExpiry: !!settled.history,
            });

            this.ctx = {
                ...loaded,
                meta: {
                    ...loaded.meta,
                    map: out.scene?.map ?? loaded.meta.map,
                },
                participants: out.participants,
                pending: out.pending,
                scene: applyScenePatch(loaded.scene, out.scene ?? {}),
            };

            return true;
        } catch (error) {
            if (error instanceof BattleRuleError) return false;

            throw error;
        }
    }

    start(): Promise<boolean> {
        return this.apply((c) => {
            const { rules } = c.meta;

            const { order } = openBattle(c.participants, {
                rng: Math.random,
                map: null,
                rules,
            });

            const scene = {
                ...c.scene,
                status: BattleStatus.ACTIVE,
                round: 1,
                turnIndex: 0,
            };

            const passed = passLostFirstTurn({
                participants: order,
                pending: [],
                scene,
                map: null,
                rules,
                hold: false,
            });

            return {
                participants: passed?.participants ?? order,
                pending: passed?.pending ?? [],
                events: passed?.actions.map(battleActionToEvent) ?? [],
                scene: {
                    status: BattleStatus.ACTIVE,
                    round: 1,
                    turnIndex: 0,
                    pendingChoice: null,
                    sceneState: null,
                    ...passed?.scene,
                },
                history: { clear: true },
            };
        });
    }
}

/** The simplest answer to an open window: nobody uses it */
async function closeWindow(
    table: Table,
    { window, refuse }: ReturnType<typeof actionsOf>
): Promise<boolean> {
    const choice = table.ctx.scene.pendingChoice;

    const pending = counterPendingOf(choice) ?? reactionPendingOf(choice);

    if (pending)
        return table.apply((c) =>
            window(c, {
                action: 'closeAll',
                windowId: pending.shown.windowId,
            })
        );

    const crit = critPendingOf(choice);

    return !!crit && table.apply((c) => refuse(c, crit));
}

async function settleWindows(
    table: Table,
    actions: ReturnType<typeof actionsOf>
) {
    for (let i = 0; table.ctx.scene.pendingChoice; i++) {
        if (i < WINDOW_CHAIN && (await closeWindow(table, actions))) continue;

        table.dropped++;
        table.ctx = {
            ...table.ctx,
            scene: { ...table.ctx.scene, pendingChoice: null },
        };
    }
}

const vitality = (p: BattleParticipant) => hp(p) + p.combatStats.tempHp;

const damageTo = (
    before: BattleParticipant[],
    after: BattleParticipant[]
): number => {
    const left = new Map(after.map((p) => [p.basicInfo.id, vitality(p)]));

    return before
        .filter((p) => p.basicInfo.side === ParticipantSide.ENEMY)
        .reduce(
            (sum, p) =>
                sum +
                Math.max(0, vitality(p) - (left.get(p.basicInfo.id) ?? 0)),
            0
        );
};

const noTurn = () => ({
    key: '',
    steps: 0,
    refused: new Set<MoveKind>(),
    used: new Set<string>(),
});

async function fight(
    table: Table,
    side: SimSide,
    spells: Spell[],
    actions: ReturnType<typeof actionsOf>
): Promise<Map<string, number>> {
    const known = new Map(spells.map((s) => [s.id, s]));

    const damage = new Map<string, number>();

    let turn = noTurn();

    const limit = iterationLimit(table.ctx.participants.length);

    for (let i = 0; i < limit; i++) {
        const { scene } = table.ctx;

        if (
            scene.status !== BattleStatus.ACTIVE ||
            scene.round > SIM_LIMITS.rounds
        )
            break;

        // a turn that passes on can open one too
        if (scene.pendingChoice) {
            await settleWindows(table, actions);
            continue;
        }

        const actor = table.current;

        const key = `${scene.round}:${actor.basicInfo.id}`;

        if (turn.key !== key) turn = { ...noTurn(), key };

        const chosen = chooseMove(
            {
                actor: withoutAbilities(actor, turn.used),
                order: table.ctx.participants,
                round: scene.round,
                rules: side.rules,
                spells: known,
            },
            turn.refused
        );

        // checks must be answered whatever the turn has spent
        const move =
            chosen?.kind === 'check' || turn.steps < SIM_LIMITS.turnSteps
                ? chosen
                : null;

        if (!move) {
            if (!(await table.apply((c) => nextTurnMutation(c)))) break;

            turn = noTurn();
            continue;
        }

        const before = table.ctx.participants;

        const done = await table.apply(actions.move(move));

        await settleWindows(table, actions);

        if (move.kind !== 'check') turn.steps++;

        if (!done) {
            turn.refused.add(move.kind);
            continue;
        }

        if ('abilityKey' in move.body)
            turn.used.add(String(move.body.abilityKey));

        const id = actor.basicInfo.id;

        damage.set(
            id,
            (damage.get(id) ?? 0) + damageTo(before, table.ctx.participants)
        );
    }

    return damage;
}

/** Math.random and Date.now belong to the battle while it is played: run battles one at a time */
export async function playBattle(
    side: SimSide,
    spells: Spell[],
    seed: number
): Promise<SimBattle> {
    const { random } = Math;

    const { now } = Date;

    Math.random = mulberry32(seed);
    Date.now = () => CLOCK;

    try {
        const campaignId = spells[0]?.campaignId ?? 'sim';

        const table = new Table(side, campaignId);

        await table.start();

        const damage = await fight(
            table,
            side,
            spells,
            actionsOf(side, spells, campaignId)
        );

        const { scene, participants } = table.ctx;

        const finished = scene.status !== BattleStatus.ACTIVE;

        const heroes = side.fighters
            .filter((p) => p.basicInfo.side === ParticipantSide.ALLY)
            .map(({ basicInfo: { id } }) => {
                const after = participants.find((p) => p.basicInfo.id === id);

                return {
                    id,
                    down: !after || !isStanding(after),
                    damage: damage.get(id) ?? 0,
                    hpShare: after
                        ? Math.max(0, hp(after)) /
                          Math.max(1, after.combatStats.maxHp)
                        : 0,
                };
            });

        return {
            won:
                finished &&
                checkVictoryConditions(participants, [], side.rules).result ===
                    'victory',
            finished,
            rounds: Math.min(scene.round, SIM_LIMITS.rounds),
            heroes,
            ...(table.dropped && { dropped: table.dropped }),
        };
    } finally {
        Math.random = random;
        Date.now = now;
    }
}
