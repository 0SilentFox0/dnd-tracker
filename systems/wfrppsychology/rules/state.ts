import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import type { SlotRedactor } from '@/lib/utils/rules/systems/types/participant';
import { PARTICIPANT_STATE } from '@/systems/wfrp/rules/public';
import type { BattleParticipant } from '@/types/battle';

export interface CompelEntry {
    group: string;
    round: number;
    kind?: 'animosity';
}

export interface FearEntry {
    rating: number;
    sl: number;
    round: number;
}

export interface PsychologyState {
    /** Tests already taken this battle, by kind, `fear:<source>` or `<passion>:<group>` */
    psychologyTested?: Record<string, number>;
    /** Unresolved Fear by source id, canon5e (p183): SL gathered so far toward `rating`, `round` of the last roll */
    fear?: Record<string, FearEntry>;
    /** In a Frenzy, canon5e (p184) */
    frenzy?: true;
    /** Round of the last Willpower test to enter a Frenzy: one try per turn */
    frenzyTried?: number;
    /** Hatred (must attack the group) or Animosity (`kind`: must insult or attack it) the fighter failed to master, canon5e (p183-184); `round` is when it took hold */
    compelled?: Record<string, CompelEntry>;
    /** Hatred group whose member this fighter killed: its `slAfterKill` Hatred then gives +2 SL (p227) */
    hatredKill?: string;
    /** The War Leader whose Leadership Test replaces Cool for this fighter's next Fear tests (p128) */
    fearTestBy?: string;
}

const FIELDS: Record<keyof PsychologyState, true> = {
    psychologyTested: true,
    fear: true,
    frenzy: true,
    frenzyTried: true,
    compelled: true,
    hatredKill: true,
    fearTestBy: true,
};

const finite = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v);

function mapOf<T>(
    raw: unknown,
    read: (value: unknown) => T | undefined
): Record<string, T> | undefined {
    if (!isRecord(raw)) return undefined;

    const kept = Object.entries(raw).flatMap(([key, v]) => {
        const value = read(v);

        return value === undefined ? [] : [[key, value] as const];
    });

    return kept.length > 0 ? Object.fromEntries(kept) : undefined;
}

const readFear = (e: unknown): FearEntry | undefined =>
    isRecord(e) && finite(e.rating) && finite(e.sl) && finite(e.round)
        ? { rating: e.rating, sl: e.sl, round: e.round }
        : undefined;

const readCompel = (e: unknown): CompelEntry | undefined =>
    isRecord(e) && typeof e.group === 'string' && finite(e.round)
        ? {
              group: e.group,
              round: e.round,
              ...(e.kind === 'animosity' && { kind: 'animosity' as const }),
          }
        : undefined;

function parse(raw: unknown): PsychologyState | undefined {
    if (!isRecord(raw)) return undefined;

    const psychologyTested = mapOf(raw.psychologyTested, (v) =>
        finite(v) ? v : undefined
    );

    const fear = mapOf(raw.fear, readFear);

    const compelled = mapOf(raw.compelled, readCompel);

    return {
        ...(psychologyTested && { psychologyTested }),
        ...(fear && { fear }),
        ...(raw.frenzy === true && { frenzy: true as const }),
        ...(finite(raw.frenzyTried) && { frenzyTried: raw.frenzyTried }),
        ...(compelled && { compelled }),
        ...(typeof raw.hatredKill === 'string' && {
            hatredKill: raw.hatredKill,
        }),
        ...(typeof raw.fearTestBy === 'string' && {
            fearTestBy: raw.fearTestBy,
        }),
    };
}

const PSYCHOLOGY_EXT = defineModuleExt<PsychologyState>(
    PARTICIPANT_STATE,
    'wfrppsychology',
    { parse, legacy: { fields: Object.keys(FIELDS), read: parse } }
);

export const PSYCHOLOGY = participantExt(PSYCHOLOGY_EXT);

export const psychologyState = (p: BattleParticipant): PsychologyState =>
    PSYCHOLOGY.of(p) ?? {};

/** A `patch` key set to `undefined` drops the field */
export const withPsychologyState = (
    p: BattleParticipant,
    patch: PsychologyState
): BattleParticipant =>
    PSYCHOLOGY.with(p, { ...psychologyState(p), ...patch });

/** Everyone sees who is afraid, frenzied or compelled */
export const redactPsychologySlot: SlotRedactor = (slot, scope, full) =>
    (scope === 'battle' &&
        PSYCHOLOGY_EXT.write(slot, PSYCHOLOGY_EXT.read(full))) ||
    slot;
