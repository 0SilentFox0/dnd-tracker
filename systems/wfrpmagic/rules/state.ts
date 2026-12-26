import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import type { SlotRedactor } from '@/lib/utils/rules/systems/types/participant';
import { type CritBonus, PARTICIPANT_STATE } from '@/systems/wfrp/rules/public';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export interface LastCast {
    spell: string;
    sl: number;
    at?: GridPoint;
    targets?: GridPoint[];
    critBonus?: CritBonus;
}

export interface DispelProgress {
    targetId: string;
    castId: string;
    progress: number;
}

/** A lasting spell of the caster that a persistent Dispel can end (canon5e, p237) */
export interface HeldSpell {
    castId: string;
    spellName: string;
    cn: number;
}

export interface MagicState {
    channelledSl?: number;
    /** Channelled this turn, so the pool needs no upkeep test (canon5e, p236) */
    channelledNow?: true;
    /** SL lost to a channelling mishap: the next miscast roll gets +10 per SL (canon5e, p236) */
    miscastSl?: number;
    /** Under a Malignant Influence: a Minor miscast becomes Major, canon5e (p237) */
    malignant?: true;
    /** A War Wizard cast spent this turn's magic: no more casting or channelling (canon5e) */
    noMagicThisTurn?: true;
    /** The spell cast last, until the caster's next turn: read by the reactive Dispel window (canon5e, p237) */
    lastCast?: LastCast;
    /** Persistent Dispel in progress: SL gathered against the held spell (canon5e, p237) */
    dispelProgress?: DispelProgress;
    /** Round of the last reactive Dispel attempt: one per round (canon5e, p237) */
    dispelRound?: number;
    held?: HeldSpell[];
}

/** Flat in the wfrp slot before the module; `held` never was */
export type FlatMagicField = Exclude<keyof MagicState, 'held'>;

const FLAT_FIELDS: Record<FlatMagicField, true> = {
    channelledSl: true,
    channelledNow: true,
    miscastSl: true,
    malignant: true,
    noMagicThisTurn: true,
    lastCast: true,
    dispelProgress: true,
    dispelRound: true,
};

const CRIT_BONUSES: Record<CritBonus, true> = {
    criticalDamage: true,
    totalPower: true,
    unstoppableForce: true,
};

const finite = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v);

const readPoint = (v: unknown): GridPoint | undefined =>
    isRecord(v) && finite(v.x) && finite(v.y) ? { x: v.x, y: v.y } : undefined;

const isCritBonus = (v: unknown): v is CritBonus =>
    typeof v === 'string' && Object.hasOwn(CRIT_BONUSES, v);

function readLastCast(v: unknown): LastCast | undefined {
    if (!isRecord(v) || typeof v.spell !== 'string' || !finite(v.sl)) return;

    const at = readPoint(v.at);

    return {
        spell: v.spell,
        sl: v.sl,
        ...(at && { at }),
        ...(Array.isArray(v.targets) && {
            targets: v.targets.flatMap((t: unknown) => readPoint(t) ?? []),
        }),
        ...(isCritBonus(v.critBonus) && { critBonus: v.critBonus }),
    };
}

const readProgress = (v: unknown): DispelProgress | undefined =>
    isRecord(v) &&
    typeof v.targetId === 'string' &&
    typeof v.castId === 'string' &&
    finite(v.progress)
        ? { targetId: v.targetId, castId: v.castId, progress: v.progress }
        : undefined;

const readHeld = (v: unknown): HeldSpell[] =>
    !Array.isArray(v)
        ? []
        : v.flatMap((h: unknown) =>
              isRecord(h) &&
              typeof h.castId === 'string' &&
              typeof h.spellName === 'string' &&
              finite(h.cn)
                  ? { castId: h.castId, spellName: h.spellName, cn: h.cn }
                  : []
          );

function parse(raw: unknown): MagicState | undefined {
    if (!isRecord(raw)) return undefined;

    const held = readHeld(raw.held);

    const lastCast = readLastCast(raw.lastCast);

    const dispelProgress = readProgress(raw.dispelProgress);

    return {
        ...(finite(raw.channelledSl) && { channelledSl: raw.channelledSl }),
        ...(raw.channelledNow === true && { channelledNow: true as const }),
        ...(finite(raw.miscastSl) && { miscastSl: raw.miscastSl }),
        ...(raw.malignant === true && { malignant: true as const }),
        ...(raw.noMagicThisTurn === true && { noMagicThisTurn: true as const }),
        ...(lastCast && { lastCast }),
        ...(dispelProgress && { dispelProgress }),
        ...(finite(raw.dispelRound) && { dispelRound: raw.dispelRound }),
        ...(held.length > 0 && { held }),
    };
}

export const MAGIC_EXT = defineModuleExt<MagicState>(
    PARTICIPANT_STATE,
    'wfrpmagic',
    { parse, legacy: { fields: Object.keys(FLAT_FIELDS), read: parse } }
);

export const MAGIC = participantExt(MAGIC_EXT);

export const magicState = (p: BattleParticipant): MagicState =>
    MAGIC.of(p) ?? {};

/** A `patch` key set to `undefined` drops the field */
export const withMagicState = (
    p: BattleParticipant,
    patch: MagicState
): BattleParticipant => MAGIC.with(p, { ...magicState(p), ...patch });

/** The pool a foe holds and the cells its last spell was aimed at are the GM's secret, the rest of its magic everyone sees */
export const redactMagicSlot: SlotRedactor = (slot, scope, full) => {
    if (scope !== 'battle') return slot;

    const {
        channelledSl: _pool,
        lastCast,
        ...rest
    } = MAGIC_EXT.read(full) ?? {};

    const { at: _at, targets: _targets, ...cast } = lastCast ?? {};

    return (
        MAGIC_EXT.write(slot, {
            ...rest,
            ...(lastCast && { lastCast: cast as LastCast }),
        }) ?? slot
    );
};
