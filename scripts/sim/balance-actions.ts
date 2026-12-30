import type { Spell } from '@prisma/client';

import '@/lib/server/systems/registry';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { prisma } from '@/lib/db';
import {
    chooseMove,
    withoutAbilities,
} from '@/lib/utils/battle/simulation/tactics';
import type { MoveKind, SimMove } from '@/lib/utils/battle/simulation/types';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

export function actionSection(name: string): ActionBudgetsRules | undefined {
    if (!name) return undefined;

    const id =
        name === 'bonusMagic' ? 'threeActionsBonusMagic' : 'threeActions';

    const preset = ACTION_BUDGET_PRESETS.find((p) => p.id === id);

    if (!preset || !['three', 'bonusMagic', 'once'].includes(name))
        throw new Error(`Невідомий --actions=${name}`);

    return name === 'once'
        ? { ...preset.rules, extraAttacks: 'once' }
        : preset.rules;
}

export const withActions = (
    rules: Ruleset,
    section: ActionBudgetsRules | undefined
): Ruleset => (section ? { ...rules, actionBudgets: section } : rules);

/** A reused campaign must not keep the section of an earlier run */
export async function storeActions(
    campaignId: string,
    section: ActionBudgetsRules | undefined
): Promise<void> {
    // in SQL: the other sections stay as stored
    await (section
        ? prisma.$executeRaw`UPDATE campaigns SET rules = jsonb_set(coalesce(rules, '{}'::jsonb), '{actionBudgets}', ${JSON.stringify(section)}::jsonb), "updatedAt" = clock_timestamp() WHERE id = ${campaignId}`
        : prisma.$executeRaw`UPDATE campaigns SET rules = rules - 'actionBudgets', "updatedAt" = clock_timestamp() WHERE id = ${campaignId}`);
}

const refusals: Record<string, number> = {};

export function countRefusal(label: string, body: Record<string, unknown>) {
    const key = `${label}: ${String(body.error)}`;

    refusals[key] = (refusals[key] ?? 0) + 1;
}

export const refusalsLine = (): string =>
    `Відмови: ${
        Object.entries(refusals)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => `${k} ${v}`)
            .join(', ') || 'немає'
    }`;

export interface TurnDeps {
    rules: Ruleset;
    scene(): BattleScene;
    alive(p: BattleParticipant): boolean;
    spells: ReadonlyMap<string, Spell>;
    abilityUsed(name: string): void;
    send(move: SimMove, actor: BattleParticipant): Promise<number>;
    end(): Promise<number>;
}

/** Acts until nothing can be paid, then ends the turn unless it has passed on by itself */
export async function spendTurn(actorId: string, deps: TurnDeps) {
    const round = deps.scene().currentRound;

    const current = () => {
        const scene = deps.scene();

        const actor = scene.initiativeOrder[scene.currentTurnIndex];

        return scene.status === 'active' &&
            scene.currentRound === round &&
            actor?.basicInfo.id === actorId
            ? actor
            : null;
    };

    const refused = new Set<MoveKind>();

    const used = new Set<string>();

    for (let step = 0; step < SIM_LIMITS.turnSteps; step++) {
        const actor = current();

        if (!actor || !deps.alive(actor)) break;

        const move = chooseMove(
            {
                actor: withoutAbilities(actor, used),
                order: deps.scene().initiativeOrder,
                round,
                rules: deps.rules,
                spells: deps.spells,
            },
            refused
        );

        if (!move) break;

        if ((await deps.send(move, actor)) !== 200) {
            refused.add(move.kind);
            continue;
        }

        if (!('abilityKey' in move.body)) continue;

        const key = String(move.body.abilityKey);

        used.add(key);

        const ability = actor.battleData.resolvedAbilities.find(
            (a) => a.key === key
        );

        if (ability && move.kind === 'ability') deps.abilityUsed(ability.name);
    }

    if (current()) await deps.end();
}
