// Answers the counter and reaction windows a step left open, as the players of a random battle would
import { pick } from '../magic-layers-parity/world';

import type { CounterWindowBody } from '@/lib/schemas/battle/battles';
import { serverCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-default';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { reactionPendingOf } from '@/lib/utils/battle/reaction/pending';
import type { Rng } from '@/lib/utils/common/rng';

export interface WindowHost {
    ctx(): BattleMutationContext;
    apply(
        label: string,
        mutate: (
            c: BattleMutationContext
        ) => MutationResult | Promise<MutationResult>
    ): Promise<boolean>;
    decide: Rng;
    now: number;
    onWindow?(): void;
    /** Answer a reaction window with one of its offered options */
    react?: boolean;
    /** A choice no request can answer is cleared, after this note */
    drop(): void;
}

export async function answerWindows(host: WindowHost): Promise<void> {
    const { apply, decide } = host;

    const windowMutation = serverCounterWindowMutation({
        now: () => host.now,
    });

    for (let i = 0; i < 8; i++) {
        const choice = host.ctx().scene.pendingChoice;

        if (!choice) return;

        const pending = counterPendingOf(choice) ?? reactionPendingOf(choice);

        if (!pending) break;

        host.onWindow?.();

        const offers: readonly {
            reactorId: string;
            slotLevels?: number[];
            system?: unknown;
            options?: { id: string; slotLevels: number[] }[];
        }[] = pending.shown.offers;

        const offer = pick(offers, decide);

        const roll = decide();

        const option =
            host.react && offer.options?.length
                ? pick(offer.options, decide)
                : undefined;

        const body = (
            option && roll < 0.75
                ? {
                      windowId: pending.shown.windowId,
                      reactorId: offer.reactorId,
                      action: 'reaction',
                      optionId: option.id,
                      ...(option.slotLevels.length && {
                          slotLevel: pick(option.slotLevels, decide),
                      }),
                  }
                : {
                      windowId: pending.shown.windowId,
                      reactorId: offer.reactorId,
                      ...(roll < 0.55
                          ? {
                                action: offer.system ? 'react' : 'counter',
                                ...(offer.slotLevels?.length && {
                                    slotLevel: pick(offer.slotLevels, decide),
                                }),
                            }
                          : { action: roll < 0.9 ? 'pass' : 'closeAll' }),
                  }
        ) as CounterWindowBody;

        const ok = await apply(`window ${body.action}`, (c) =>
            windowMutation(c, body)
        );

        if (!ok)
            await apply('window closeAll', (c) =>
                windowMutation(c, {
                    action: 'closeAll',
                    windowId: pending.shown.windowId,
                })
            );
    }

    if (host.ctx().scene.pendingChoice) host.drop();
}
