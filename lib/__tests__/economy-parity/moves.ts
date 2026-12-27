// The requests of a random battle: each move is a thunk, so that the same request can be sent twice
import { pick } from '../magic-layers-parity/world';
import { CLOCK, type Table } from './harness';

import { answerWindows } from '@/lib/__tests__/helpers/battle-windows';
import {
    attackBodySchema,
    castSpellInputSchema,
} from '@/lib/schemas/battle/battles';
import { createAbilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-mutation';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { createBonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { checkRollMutation } from '@/lib/server/battles/mutations/check-roll/check-roll-mutation';
import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { sensorMoveMutation } from '@/lib/server/battles/mutations/sensor-move/sensor-move-mutation';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { createSwapGearMutation } from '@/lib/server/battles/mutations/swap-gear/swap-gear-mutation';
import { zoneMoveMutation } from '@/lib/server/battles/mutations/zone-move/zone-move-mutation';
import { mutateSystemOperation } from '@/lib/server/battles/operations/system-operations';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { actionsOf, coreActionsOn } from '@/lib/utils/battle/actions/access';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import type { Rng } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';

export type Thunk = () => Promise<boolean>;

export interface Play {
    table: Table;
    decide: Rng;
    spells: readonly KnownSpell[];
    /** Sides of the attack die */
    die: number;
}

export interface KnownSpell {
    id: string;
    cost?: string | null;
    targeting?: { kind?: string | null } | null;
}

export type Move = (play: Play, actor: BattleParticipant) => Thunk | null;

const attack = createAttackMutation(undefined, { serverRolls: true });

const spell = createSpellMutation(undefined, { serverRolls: true });

const action = createAbilityActionMutation();

const bonus = createBonusActionMutation();

export const foesOf = ({ table }: Play, actor: BattleParticipant) =>
    table.ctx.participants.filter(
        (p) =>
            p.basicInfo.side !== actor.basicInfo.side &&
            p.combatStats.status === 'active'
    );

const others = ({ table }: Play, actor: BattleParticipant) =>
    table.ctx.participants.filter((p) => p.basicInfo.id !== actor.basicInfo.id);

const idOf = (p: BattleParticipant) => p.basicInfo.id;

const cellNear = (p: BattleParticipant, decide: Rng) => {
    const at = p.battleData.position ?? { x: 4, y: 4 };

    const step = () => Math.floor(decide() * 5) - 2;

    return {
        x: Math.min(9, Math.max(0, at.x + step())),
        y: Math.min(7, Math.max(0, at.y + step())),
    };
};

export const strike = (secondary: boolean): Move => {
    return (play, actor) => {
        const { decide, table } = play;

        const foes = foesOf(play, actor);

        if (!foes.length || !actor.battleData.attacks.length) return null;

        const chosen = secondary
            ? actor.battleData.attacks.find((a) => a.hand === 'off')
            : pick(
                  actor.battleData.attacks.filter((a) => a.hand !== 'off'),
                  decide
              );

        if (!chosen) return null;

        const natural = decide();

        const body = attackBodySchema.parse({
            attackerId: idOf(actor),
            targetId: idOf(pick(foes, decide)),
            attackId: chosen.id ?? chosen.name,
            d20Roll:
                natural < 0.08
                    ? 1
                    : natural < 0.2
                      ? play.die
                      : 2 + Math.floor(decide() * (play.die - 2)),
            ...(secondary && { secondary: true }),
        });

        const label = `${secondary ? 'offhand' : 'attack'} ${idOf(actor)}`;

        return () => table.apply(label, (c) => attack(c, body));
    };
};

export const castOf = (cost?: string): Move => {
    return (play, actor) => {
        const { decide, table } = play;

        const known = play.spells.filter(
            (s) =>
                actor.spellcasting.knownSpells.includes(s.id) &&
                (!cost || s.cost === cost)
        );

        if (!known.length) return null;

        const chosen = pick(known, decide);

        const kind = chosen.targeting?.kind;

        const foes = foesOf(play, actor);

        const targets =
            kind === 'self' || !foes.length
                ? [idOf(actor)]
                : kind === 'ally'
                  ? [idOf(actor)]
                  : [idOf(pick(foes, decide))];

        const long = decide() < 0.12;

        const body = castSpellInputSchema.parse({
            casterId: idOf(actor),
            spellId: chosen.id,
            targetIds: targets,
            optionIndex: 0,
            targetCell: cellNear(actor, decide),
            ...(long && { castingRounds: 2 }),
        });

        const label = `${long ? 'longcast' : 'cast'} ${idOf(actor)} ${chosen.id} ${chosen.cost}`;

        return () => table.apply(label, (c) => spell(c, body));
    };
};

const ownAbilities = (p: BattleParticipant, event: string) =>
    p.battleData.resolvedAbilities.filter(
        (a) => a.trigger.event === event && !a.limits?.legendaryCost
    );

export const abilityOf = (event: 'action' | 'bonusAction'): Move => {
    return (play, actor) => {
        const { decide, table } = play;

        const list = ownAbilities(actor, event);

        if (!list.length) return null;

        const chosen = pick(list, decide);

        const self = (chosen.effects as readonly AnyEffect[]).every(
            (e) =>
                e.kind === 'maneuver' ||
                (e as { target?: string }).target === 'self'
        );

        const foes = foesOf(play, actor);

        const aimed =
            foes.length &&
            (!self ||
                (chosen.effects as readonly AnyEffect[]).some(
                    (e) => e.kind === 'maneuver'
                ));

        const body = {
            participantId: idOf(actor),
            abilityKey: chosen.key,
            targetParticipantIds: aimed ? [idOf(pick(foes, decide))] : [],
            targetCell: cellNear(actor, decide),
        };

        const run = event === 'action' ? action : bonus;

        const label = `${event} ${idOf(actor)} ${chosen.key}`;

        return () => table.apply(label, (c) => run(c, body));
    };
};

const basic: Move = (play, actor) => {
    const { table, decide } = play;

    const { rules } = table.ctx.meta;

    if (!coreActionsOn(rules)) return null;

    const key = pick(Object.keys(actionsOf(rules).catalog), decide);

    const near = actionsOf(rules).targets(
        key as never,
        actor,
        table.ctx.participants,
        table.ctx.meta.map
    );

    const pool = near.length ? near : foesOf(play, actor);

    const targeted = [
        'help',
        'grapple',
        'freeAlly',
        'shove',
        'readiedAttack',
    ].includes(key);

    if (targeted && !pool.length) return null;

    const body = {
        action: key,
        participantId: idOf(actor),
        ...(targeted && { targetId: idOf(pick(pool, decide)) }),
        ...(key === 'shove' && { mode: decide() < 0.5 ? 'prone' : 'push' }),
    };

    return () =>
        table.apply(`core ${idOf(actor)} ${key}`, (c) =>
            mutateSystemOperation('core-action', 'no core actions')(c, body)
        );
};

const readied: Move = (play) => {
    const { table, decide } = play;

    const holder = table.ctx.participants.find(
        (p) => p.battleData.readied && p !== table.current
    );

    if (!holder) return null;

    const foes = foesOf(play, holder);

    if (!foes.length) return null;

    const body = {
        action: 'readiedAttack',
        participantId: idOf(holder),
        targetId: idOf(pick(foes, decide)),
    };

    return () =>
        table.apply(`readied ${idOf(holder)}`, (c) =>
            mutateSystemOperation('core-action', 'no core actions')(c, body)
        );
};

export const walk: Move = ({ table, decide }, actor) => {
    const body = { participantId: idOf(actor), to: cellNear(actor, decide) };

    return () =>
        table.apply(`move ${idOf(actor)}`, (c) => moveMutation(c, body));
};

export const zone: Move = ({ table, decide }, actor) => {
    const body = { zoneId: `zone-${idOf(actor)}`, to: cellNear(actor, decide) };

    return () =>
        table.apply(`zone ${idOf(actor)}`, (c) => zoneMoveMutation(c, body));
};

const sensor: Move = ({ table, decide }, actor) => {
    const body = {
        sensorId: `eye-${idOf(actor)}`,
        to: cellNear(actor, decide),
    };

    return () =>
        table.apply(`sensor ${idOf(actor)}`, (c) =>
            sensorMoveMutation(c, body)
        );
};

const gear: Move = ({ table }, actor) => {
    if (actor.basicInfo.sourceType !== 'character') return null;

    const swap = createSwapGearMutation({
        loadCharacter: (async () => ({ campaignId: 'c1' })) as never,
        buildContext: (async () => ({})) as never,
        fromCharacter: (async () => actor) as never,
    });

    return () =>
        table.apply(`gear ${idOf(actor)}`, (c) =>
            swap(c, { participantId: idOf(actor) })
        );
};

export const legendary: Move = (play) => {
    const { table, decide } = play;

    const holders = table.ctx.participants.filter(
        (p) => p.battleData.legendary?.actions && p !== table.current
    );

    if (!holders.length) return null;

    const holder = pick(holders, decide);

    const foes = foesOf(play, holder);

    if (!foes.length) return null;

    const abilities = holder.battleData.resolvedAbilities.filter(
        (a) => a.limits?.legendaryCost
    );

    const option =
        abilities.length && decide() < 0.6
            ? {
                  kind: 'ability',
                  abilityKey: pick(abilities, decide).key,
                  targetIds: [idOf(pick(foes, decide))],
              }
            : {
                  kind: 'attack',
                  attackIndex: 0,
                  targetId: idOf(pick(foes, decide)),
              };

    return () =>
        table.apply(`legendary ${idOf(holder)} ${option.kind}`, (c) =>
            mutateSystemOperation('legendary', 'no legendary actions')(c, {
                participantId: idOf(holder),
                option,
            })
        );
};

/** A cast out of turn: the reaction is what it costs */
export const offTurnReaction: Move = (play) => {
    const { table, decide } = play;

    const rest = others(play, table.current);

    return rest.length ? castOf('reaction')(play, pick(rest, decide)) : null;
};

export const next: Move = ({ table }) => {
    return () => table.apply('next', (c) => nextTurnMutation(c));
};

/** [move, weight] */
export const CORE_MOVES: [Move, number][] = [
    [strike(false), 14],
    [strike(true), 4],
    [castOf('action'), 5],
    [castOf('bonusAction'), 4],
    [castOf('reaction'), 2],
    [offTurnReaction, 3],
    [abilityOf('action'), 10],
    [abilityOf('bonusAction'), 14],
    [basic, 7],
    [readied, 3],
    [walk, 3],
    [zone, 3],
    [sensor, 3],
    [gear, 2],
    [legendary, 4],
];

/** Windows and dice a step left waiting */
export async function settle(play: Play): Promise<void> {
    const { table, decide } = play;

    await answerWindows({
        ctx: () => table.ctx,
        apply: (label, mutate) => table.apply(label, mutate),
        decide,
        now: CLOCK,
        react: true,
        drop: () => {
            table.ctx = {
                ...table.ctx,
                scene: { ...table.ctx.scene, pendingChoice: null },
            };
        },
    });

    for (let i = 0; i < 4; i++) {
        const rolls = table.ctx.participants.flatMap((p) =>
            openChecksOf(p).map((check) => ({
                participantId: idOf(p),
                checkId: check.id,
                dice: 'auto' as const,
            }))
        );

        if (!rolls.length) return;

        const ok = await table.apply('checks', (c) =>
            checkRollMutation(c, { rolls })
        );

        if (!ok) return;
    }
}
