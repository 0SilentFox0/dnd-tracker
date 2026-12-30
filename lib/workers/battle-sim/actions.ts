// The production actions of one simulated side, with the loaders answered from memory
import type { Spell } from '@prisma/client';

import {
    abilityActionSchema,
    attackBodySchema,
    bonusActionSchema,
    castSpellSchema,
    checkRollSchema,
    type SpellRequestData,
} from '@/lib/schemas/battle/battles';
import { createAbilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-mutation';
import type { AttackBody } from '@/lib/server/battles/mutations/attack/attack-input';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { createBonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { createCheckRollMutation } from '@/lib/server/battles/mutations/check-roll/check-roll-mutation';
import { createCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-mutation';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { interruptSpellsIn } from '@/lib/server/battles/reactions/load-reaction-spells';
import { type CritPending } from '@/lib/utils/battle/crit-choice/pending';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { SimMove, SimSide } from '@/lib/utils/battle/simulation/types';

export type Mutate = (
    ctx: BattleMutationContext
) => MutationResult | Promise<MutationResult>;

export function actionsOf(side: SimSide, spells: Spell[], campaignId: string) {
    const rows = new Map(spells.map((s) => [s.id, { ...s, campaignId }]));

    const picked = (ids: string[]) => ids.flatMap((id) => rows.get(id) ?? []);

    const parseInput = async (
        _rules: unknown,
        kind: 'attackInput' | 'castInput'
    ) => side.inputs[kind];

    // summoning is outside the simulation
    const summon = { loadPool: async () => ({ units: [], races: [] }) };

    const attackDeps = {
        ...summon,
        parseInput,
        loadSpells: async (_: string, ids: string[], answers: string[]) =>
            picked([...new Set([...ids, ...answers])]),
    };

    const spellDeps = {
        ...summon,
        parseInput,
        // zone keys hide the caster from players, there are none here
        zoneKey: (base: string) => base,
        loadSpell: async (id: string) => rows.get(id) ?? null,
        loadSpells: async (_: string, ids: string[]) => picked(ids),
        loadInterruptSpells: async (_: string, ids: string[]) =>
            interruptSpellsIn(picked(ids)),
    };

    const rolled = { serverRolls: true };

    const attack = createAttackMutation(attackDeps, rolled);

    const spell = createSpellMutation(spellDeps, rolled);

    const bonus = createBonusActionMutation(summon);

    const ability = createAbilityActionMutation(summon);

    const check = createCheckRollMutation(summon);

    const window = createCounterWindowMutation({
        spell: (options) => createSpellMutation(spellDeps, options),
        attack: (ctx, body, resume, replay) =>
            createAttackMutation(attackDeps, replay)(ctx, body, resume),
    });

    // no held die or negation is taken, a critical without a choice brings a random effect
    const refuse = (
        ctx: BattleMutationContext,
        { shown, hidden }: CritPending
    ) => {
        const requester = {
            ...ctx,
            userId: hidden.userId,
            isDM: hidden.isDM,
        };

        const resume = {
            seed: hidden.seed,
            choices: {},
            reactionChoices: hidden.reactionChoices,
        };

        const replay = { serverRolls: hidden.serverRolls };

        return shown.action === 'attack'
            ? createAttackMutation(attackDeps, replay)(
                  requester,
                  hidden.request as AttackBody,
                  resume
              )
            : createSpellMutation(spellDeps, replay)(
                  requester,
                  hidden.request as SpellRequestData,
                  resume
              );
    };

    const move = ({ kind, body }: SimMove): Mutate => {
        switch (kind) {
            case 'attack':
                return (c) => attack(c, attackBodySchema.parse(body));
            case 'spell':
                return (c) => spell(c, castSpellSchema.parse(body));
            case 'bonus':
                return (c) => bonus(c, bonusActionSchema.parse(body));
            case 'ability':
                return (c) => ability(c, abilityActionSchema.parse(body));
            case 'check':
                return (c) => check(c, checkRollSchema.parse(body));
        }
    };

    return { move, window, refuse };
}
