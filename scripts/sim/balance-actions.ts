import { openCheckRolls } from './start-check';

import { prisma } from '@/lib/db';
import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { canPay } from '@/lib/utils/battle/economy/access';
import {
    ATTACK_COST,
    costOfAbility,
    costOfSpell,
} from '@/lib/utils/battle/economy/costs';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import { usableAbilities } from '@/lib/utils/battle/view';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

/** Guards against an act that costs nothing and can be repeated */
const TURN_STEP_LIMIT = 12;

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
    abilityTargets(
        actor: BattleParticipant,
        ability: ResolvedAbility,
        foes: BattleParticipant[]
    ): string[] | null;
    bonus(body: object): Promise<number>;
    ability(body: object): Promise<number>;
    abilityUsed(name: string): void;
    /** Null when no spell can be paid */
    spell(
        actor: BattleParticipant,
        foes: BattleParticipant[],
        payable: (row: Parameters<typeof toCastableSpell>[0]) => boolean
    ): Promise<number | null>;
    attack(
        actor: BattleParticipant,
        foes: BattleParticipant[]
    ): Promise<number>;
    check(body: object): Promise<number>;
    end(): Promise<number>;
}

type Move = (
    actor: BattleParticipant,
    foes: BattleParticipant[]
) => Promise<number | null>;

function movesOf(deps: TurnDeps): Array<[string, Move]> {
    const { rules } = deps;

    const used = new Set<string>();

    const ofUnit =
        (
            trigger: 'bonusAction' | 'action',
            send: (body: object) => Promise<number>
        ): Move =>
        async (actor, foes) => {
            if (actor.basicInfo.sourceType !== 'unit') return null;

            for (const ability of usableAbilities(
                actor,
                trigger,
                deps.scene().currentRound
            )) {
                if (trigger === 'action' && !ability.limits?.perBattle)
                    continue;

                if (
                    used.has(ability.key) ||
                    !canPay(actor, costOfAbility(ability), rules)
                )
                    continue;

                const targets = deps.abilityTargets(actor, ability, foes);

                if (!targets) continue;

                used.add(ability.key);

                const status = await send({
                    participantId: actor.basicInfo.id,
                    abilityKey: ability.key,
                    targetParticipantIds: targets,
                });

                if (status === 200 && trigger === 'action')
                    deps.abilityUsed(ability.name);

                return status;
            }

            return null;
        };

    return [
        ['bonus', ofUnit('bonusAction', deps.bonus)],
        ['ability', ofUnit('action', deps.ability)],
        [
            'spell',
            (actor, foes) =>
                deps.spell(actor, foes, (row) =>
                    canPay(
                        actor,
                        costOfSpell(toCastableSpell(row).definition),
                        rules
                    )
                ),
        ],
        [
            'attack',
            async (actor, foes) =>
                actor.battleData.attacks[0] &&
                (canAttackFromPool(actor) || canPay(actor, ATTACK_COST, rules))
                    ? deps.attack(actor, foes)
                    : null,
        ],
    ];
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

    const moves = movesOf(deps);

    const refused = new Set<string>();

    for (let step = 0; step < TURN_STEP_LIMIT; step++) {
        const actor = current();

        if (!actor || !deps.alive(actor)) break;

        const order = deps.scene().initiativeOrder;

        const checks = openCheckRolls(order);

        if (checks && !refused.has('check')) {
            if ((await deps.check(checks)) !== 200) refused.add('check');

            continue;
        }

        const foes = order.filter(
            (p) => p.basicInfo.side !== actor.basicInfo.side && deps.alive(p)
        );

        if (foes.length === 0) break;

        let acted = false;

        for (const [kind, move] of moves) {
            if (refused.has(kind)) continue;

            const status = await move(actor, foes);

            if (status === null) continue;

            if (status !== 200) refused.add(kind);

            acted = true;

            break;
        }

        if (!acted) break;
    }

    if (current()) await deps.end();
}
