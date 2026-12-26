import { executeReactions } from './execute';
import { reactionOffers } from './offers';
import type {
    ChosenReaction,
    ReactionOffer,
    ReactionTriggerInfo,
} from './types';

import type { ReactionPicker } from '@/lib/utils/battle/crit-choice/types';
import type { DmIds } from '@/lib/utils/battle/participant/control/control-ownership';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';

export { withoutReaction } from './execute';

export interface HeldReaction {
    key: string;
    info: ReactionTriggerInfo;
    offers: ReactionOffer[];
}

export function createReactionGate(opts: {
    spells: ReadonlyMap<string, CastableSpell>;
    choices?: Record<string, ChosenReaction[]>;
    dmUserIds: DmIds;
}): { react: ReactionPicker; held(): HeldReaction | null } {
    const seen = new Map<string, number>();

    let held: HeldReaction | null = null;

    const react: ReactionPicker = (flow, info) => {
        const base = `${info.on}:${info.targetId}`;

        const n = seen.get(base) ?? 0;

        seen.set(base, n + 1);

        const key = `react:${base}:${n}`;

        const offers = reactionOffers({
            info,
            participants: flow.ps,
            spells: opts.spells,
            rules: flow.ctx.rules,
            map: flow.ctx.map,
            round: flow.ctx.round,
            dmUserIds: opts.dmUserIds,
        });

        if (offers.length === 0) return undefined;

        const chosen = opts.choices?.[key];

        if (chosen === undefined) {
            held ??= { key, info, offers };

            return undefined;
        }

        return executeReactions(flow, {
            info,
            offers,
            chosen,
            spells: opts.spells,
        });
    };

    return { react, held: () => held };
}
