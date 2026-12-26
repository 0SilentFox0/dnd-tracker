import { createCritGate } from './gate';
import type { CritPicker, CritResume } from './types';

import { critCatalogOf } from '@/lib/utils/battle/attack/crit/rules';
import { dmIdsIn } from '@/lib/utils/battle/participant/control/control-ownership';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { createReactionGate } from '@/lib/utils/battle/reaction/gate';
import { openReactionWindow } from '@/lib/utils/battle/reaction/pending';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Rng } from '@/lib/utils/common/rng';
import { mulberry32, rewindable } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

interface RunWithCritChoiceOptions {
    action: 'attack' | 'spell';
    actorId: string;
    request: unknown;
    enabled: boolean;
    serverRolls?: boolean;
    resume?: CritResume;
    /** replays a stored request with its original seed (no crit resume) */
    seed?: number;
    /** absent = reactions disabled */
    reactions?: { spells: ReadonlyMap<string, CastableSpell> };
    run(env: {
        rng: Rng;
        crit: CritPicker;
    }): MutationResult | Promise<MutationResult>;
}

export async function runWithCritChoice(
    ctx: BattleMutationContext,
    opts: RunWithCritChoiceOptions
): Promise<MutationResult> {
    const seed =
        opts.resume?.seed ?? opts.seed ?? Math.floor(Math.random() * 2 ** 32);

    const rng = rewindable(
        !opts.resume && opts.seed === undefined && ctx.rng
            ? ctx.rng
            : mulberry32(seed)
    );

    const catalog = critCatalogOf(ctx.meta.rules);

    const { heldDie } = ruleSystemOf(ctx.meta.rules).combat;

    const openGates = () => {
        const gate = createCritGate({
            rng,
            heldDie,
            catalog,
            choices: opts.resume?.choices,
            riderChoices: opts.resume?.riderChoices,
            negateChoices: opts.resume?.negateChoices,
        });

        const reaction = opts.reactions
            ? createReactionGate({
                  spells: opts.reactions.spells,
                  choices: opts.resume?.reactionChoices,
                  dmUserIds: dmIdsIn(ctx),
              })
            : undefined;

        const crit: CritPicker = reaction
            ? Object.assign(gate.pick, { react: reaction.react })
            : gate.pick;

        return { gate, reaction, crit };
    };

    const { gate, reaction, crit: picker } = openGates();

    const crit = Object.assign(picker, { dry: () => openGates().crit });

    const ran = await opts.run({ rng, crit });

    const result = heldDie && gate.spent.length
        ? {
              ...ran,
              participants: gate.spent.reduce(
                  (ps, s) => heldDie.consume(ps, s.holderId, s.effectId),
                  ran.participants
              ),
          }
        : ran;

    const critAnswered = !!opts.resume && opts.resume.critAnswered !== false;

    const reactionChoices = opts.resume?.reactionChoices;

    const held = reaction?.held();

    if (held)
        return openReactionWindow(ctx, {
            actorId: opts.actorId,
            trigger: held.info,
            offers: held.offers,
            hidden: {
                action: opts.action,
                request: opts.request,
                seed,
                ...(opts.serverRolls && { serverRolls: true }),
                key: held.key,
                reactionChoices: reactionChoices ?? {},
                ...(critAnswered &&
                    opts.resume && {
                        critResume: {
                            choices: opts.resume.choices,
                            riderChoices: opts.resume.riderChoices,
                            negateChoices: opts.resume.negateChoices,
                        },
                    }),
            },
            now: Date.now(),
        });

    if (critAnswered)
        return { ...result, scene: { ...result.scene, pendingChoice: null } };

    const critPause = opts.enabled && gate.triggers.length > 0;

    if (!critPause && gate.offers.length === 0 && gate.negations.length === 0)
        return opts.resume
            ? { ...result, scene: { ...result.scene, pendingChoice: null } }
            : result;

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: {
            pendingChoice: {
                shown: {
                    action: opts.action,
                    actorId: opts.actorId,
                    triggers: critPause ? gate.triggers : [],
                    ...(gate.offers.length > 0 && { riders: gate.offers }),
                    ...(gate.negations.length > 0 && {
                        negations: gate.negations,
                    }),
                },
                hidden: {
                    request: opts.request,
                    seed,
                    ...(opts.serverRolls && { serverRolls: true }),
                    userId: ctx.userId,
                    isDM: ctx.isDM,
                    ...(reactionChoices && { reactionChoices }),
                },
            },
        },
        response: { pendingChoice: true },
    };
}
