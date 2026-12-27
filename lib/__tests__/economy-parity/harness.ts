// One fight through the production mutations; every step leaves a picture of the whole table
import { canon, hash } from '../magic-layers-parity/canon';
import { clientView } from './client-view';
import { count, type Counts } from './coverage';

import { BattleStatus } from '@/lib/constants/battle';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createStartMutation } from '@/lib/server/battles/mutations/start/start-mutation';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { modeEnter } from '@/lib/utils/battle/modes/server';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { settleCheckPause } from '@/lib/utils/battle/pipeline/run-battle-mutation/check-pause';
import { settlePhase } from '@/lib/utils/battle/pipeline/run-battle-mutation/settle';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import {
    calculateInitiative,
    sortByInitiative,
} from '@/lib/utils/battle/turn/initiative/initiative';
import { runJoinTriggers } from '@/lib/utils/battle/turn/round/join-triggers';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export const CLOCK = 1_700_000_000_000;

export interface Step {
    label: string;
    hash: string;
    /** The full canonical picture, kept for a dump only */
    state?: string;
}

interface Refusal {
    code: string;
    message: string;
    params?: unknown;
}

function refusalOf(error: unknown): Refusal {
    // a crash of the code or a malformed request is a hole in the net, not a part of the battle
    if (
        !(error instanceof Error) ||
        error instanceof TypeError ||
        error instanceof ReferenceError ||
        error.name === 'ZodError'
    )
        throw error;

    const { code, params } = error as { code?: string; params?: unknown };

    return { code: code ?? error.name, message: error.message, params };
}

export interface TableSetup {
    participants: BattleParticipant[];
    rules: Ruleset;
    map: BattleMapConfig | null;
    rng: Rng;
    drawn(): number;
    counts: Counts;
    keepState?: boolean;
}

export class Table {
    readonly steps: Step[] = [];

    ctx: BattleMutationContext;

    constructor(private readonly setup: TableSetup) {
        const fresh = context({
            participants: setup.participants,
            rng: setup.rng,
            isDM: true,
        });

        this.ctx = {
            ...fresh,
            userId: 'dm',
            scene: { ...fresh.scene, status: BattleStatus.PREPARED },
            meta: {
                ...fresh.meta,
                rules: setup.rules,
                map: setup.map,
                createdAt: new Date(CLOCK),
                setup: [{ id: 'x', type: 'unit', side: 'ally' }] as never,
            },
        };
    }

    get current(): BattleParticipant {
        return this.ctx.participants[this.ctx.scene.turnIndex];
    }

    of(id: string): BattleParticipant {
        return this.ctx.participants.find(
            (p) => p.basicInfo.id === id
        ) as BattleParticipant;
    }

    /** A change no request of the scenario makes (a state the content would set up) */
    edit(id: string, change: (p: BattleParticipant) => BattleParticipant) {
        this.ctx = {
            ...this.ctx,
            participants: this.ctx.participants.map((p) =>
                p.basicInfo.id === id ? change(p) : p
            ),
        };
    }

    async apply(
        label: string,
        mutate: (
            c: BattleMutationContext
        ) => MutationResult | Promise<MutationResult>
    ): Promise<boolean> {
        const loaded = this.ctx;

        const { rng } = this.setup;

        let refusal: Refusal | undefined;

        let events: unknown[] = [];

        try {
            const settled = settleCheckPause(loaded, await mutate(loaded), rng);

            const out = settlePhase({
                loaded,
                withPlan: settled,
                isDryRun: false,
                rng,
                skipGrantExpiry: !!settled.history,
            });

            events = out.events ?? [];

            const map = out.scene?.map ?? loaded.meta.map;

            this.ctx = {
                ...loaded,
                meta: { ...loaded.meta, map },
                participants: out.participants,
                pending: out.pending,
                scene: applyScenePatch(loaded.scene, out.scene ?? {}),
            };
        } catch (caught) {
            refusal = refusalOf(caught);
        }

        this.record(label, loaded.participants, events, refusal);

        return !refusal;
    }

    private record(
        label: string,
        before: BattleParticipant[],
        events: unknown[],
        refusal: Refusal | undefined
    ) {
        const { participants, scene, meta } = this.ctx;

        const view = {
            participants,
            map: meta.map ?? null,
            rules: meta.rules,
            round: scene.round,
        };

        const picture = {
            participants,
            events,
            refusal,
            draws: this.setup.drawn(),
            scene: {
                round: scene.round,
                turnIndex: scene.turnIndex,
                status: scene.status,
                pendingChoice: scene.pendingChoice,
                zones: meta.map?.spellZones,
                sensors: meta.map?.sensors,
            },
            views: participants.map((p) => clientView(p, view)),
        };

        this.steps.push({
            label,
            hash: hash(picture).slice(0, 8),
            ...(this.setup.keepState && { state: canon(picture) }),
        });

        count(this.setup.counts, {
            label,
            before,
            after: participants,
            refusal,
        });
    }

    /** What `buildStartOrder` does after it has read the rows */
    start(): Promise<boolean> {
        const { participants: field, rules, rng } = this.setup;

        const run = { round: 1, rng, rules, map: this.ctx.meta.map };

        return this.apply(
            'start',
            createStartMutation(async () => {
                const aured = applyBakedAuras(
                    field,
                    new Set(field.map((p) => p.basicInfo.id))
                );

                const joined = runJoinTriggers(
                    aured.map((p) => modeEnter(null, p)),
                    run
                ).participants;

                const begun = runAbilities(
                    joined,
                    { type: 'roundStart' },
                    run
                ).participants;

                const rolled = begun.map((p) => ({
                    ...p,
                    abilities: {
                        ...p.abilities,
                        initiative: calculateInitiative(p, begun, { rules }),
                    },
                }));

                return {
                    order: fireFirstTurnMechanics(
                        sortByInitiative(rolled, rules),
                        run
                    ).participants,
                    reserve: [],
                    triggerLogEntries: [],
                    heroesRead: [],
                };
            })
        );
    }
}
