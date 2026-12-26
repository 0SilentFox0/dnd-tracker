import { textRef } from '@/lib/i18n/translate/text-ref';
import { sitOutReason } from '@/lib/utils/abilities/engine/core/participants';
import { logFields } from '@/lib/utils/battle/log/lines';
import {
    systemEntry,
    type SystemEntryEnv,
    type SystemEntryState,
} from '@/lib/utils/battle/turn/system-entry';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine } from '@/types/text';

type SitOutReason = NonNullable<ReturnType<typeof sitOutReason>>;

const KEYS = {
    asleep: {
        one: 'battleLog.turn.skipAsleep',
        many: 'battleLog.turn.skipAsleepMany',
    },
    waking: {
        one: 'battleLog.turn.skipWaking',
        many: 'battleLog.turn.skipWakingMany',
    },
} as const;

const lineOf = (reason: SitOutReason, names: readonly string[]): LogLine =>
    names.length === 1
        ? textRef(KEYS[reason].one, { name: names[0] })
        : textRef(KEYS[reason].many, { names: names.join(', ') });

function reasonOf({ log }: BattleAction): SitOutReason | null {
    const line = log?.[0];

    if (typeof line !== 'object') return null;

    const found = Object.entries(KEYS).find(([, { one, many }]) =>
        [one, many].some((key) => key === line.message)
    );

    return found ? (found[0] as SitOutReason) : null;
}

const namingOnly = (
    e: BattleAction,
    reason: SitOutReason,
    targets: BattleAction['targets']
): BattleAction => ({
    ...e,
    targets,
    ...logFields(
        lineOf(
            reason,
            targets.map((t) => t.participantName)
        )
    ),
});

/** The shared entry of those who sit out, naming only the known ones; any other entry comes back as it is */
export function sitOutKnownTo(
    e: BattleAction,
    knows: (participantId: string) => boolean
): BattleAction {
    const reason = reasonOf(e);

    if (!reason) return e;

    const known = e.targets.filter((t) => knows(t.participantId));

    return known.length === 0 || known.length === e.targets.length
        ? e
        : namingOnly(e, reason, known);
}

/** One entry per reason and round for everybody who loses a turn in the same advance */
export function pushSitOut(
    st: SystemEntryState & { round: number },
    env: SystemEntryEnv,
    p: BattleParticipant
): void {
    const reason = sitOutReason(p, st.round);

    if (!reason) return;

    const sitter = {
        participantId: p.basicInfo.id,
        participantName: p.basicInfo.name,
    };

    const at = st.log.findIndex(
        (e) => e.round === st.round && reasonOf(e) === reason
    );

    if (at < 0) {
        st.log.push(
            systemEntry(
                st,
                env,
                st.round,
                lineOf(reason, [sitter.participantName]),
                'skip-asleep',
                [sitter]
            )
        );

        return;
    }

    const entry = st.log[at];

    if (entry.targets.some((t) => t.participantId === sitter.participantId))
        return;

    st.log[at] = namingOnly(entry, reason, [...entry.targets, sitter]);
}
