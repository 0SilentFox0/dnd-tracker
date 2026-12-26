import { findParticipant } from './participants';

import type { AbilityKey } from '@/lib/constants/abilities';
import { resolveFlat, usesScale } from '@/lib/utils/abilities/engine/core/formula/flat';
import { countMarks } from '@/lib/utils/abilities/engine/effects/marks';
import type {
    AnyEffect,
    AttackKind,
    DamageKind,
    FlagEffect,
    FlagKey,
    Flat,
    StaticEffect,
    StatKey,
} from '@/lib/utils/abilities/schema';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type {
    AbilityEvent,
    AbilitySource,
    ResolvedAbility,
} from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type ModifierQuery =
    | {
          stat: StatKey;
          scale?: string;
          attackKind?: AttackKind;
          saveAbility?: AbilityKey;
          skill?: SkillKey;
          checkAbility?: AbilityKey;
      }
    | { stats: readonly StatKey[] }
    | {
          damage: {
              kind: DamageKind;
              school?: string | null;
              targetId?: string;
              ability?: AbilityKey;
          };
      }
    | { flag: FlagKey }
    | { flags: readonly FlagKey[] }
    | { systemKind: string; event?: AbilityEvent | null };

export interface ModifierEntry {
    label: LogLine;
    sourceType: AbilitySource['type'] | 'effect' | 'action';
    flat: number;
    percent: number;
    atLeast?: number;
    roll?: string;
    times?: number;
    flag?: FlagEffect;
    icon?: string | null;
    source?: LogLine;
    condition?: string;
    effect?: AnyEffect;
    stat?: StatKey;
    ownerId?: string;
    ability?: Pick<ResolvedAbility, 'key' | 'limits'>;
}

export type EntryMeta = Pick<
    ModifierEntry,
    'label' | 'sourceType' | 'icon' | 'source' | 'condition' | 'ability'
>;

export interface ModifierContext {
    query: ModifierQuery;
    participants: BattleParticipant[];
    /** Scale flags are being collected: conditions see own numbers, or they would ask for the flags again */
    ownScales?: true;
}

export function matchesQuery(effect: AnyEffect, query: ModifierQuery): boolean {
    if ('systemKind' in query) return effect.kind === query.systemKind;

    if ('stats' in query)
        return (
            effect.kind === 'modifyStat' &&
            query.stats.includes(effect.stat) &&
            !effect.saveAbility &&
            !effect.skill &&
            !effect.checkAbility &&
            !effect.attackKind
        );

    if ('stat' in query) {
        return (
            effect.kind === 'modifyStat' &&
            effect.stat === query.stat &&
            (!query.scale || effect.scale === query.scale) &&
            (!effect.saveAbility || effect.saveAbility === query.saveAbility) &&
            (!effect.skill || effect.skill === query.skill) &&
            (!effect.checkAbility ||
                effect.checkAbility === query.checkAbility) &&
            (!effect.attackKind ||
                !query.attackKind ||
                effect.attackKind === query.attackKind)
        );
    }

    if ('damage' in query) {
        if (effect.kind !== 'damageBonus') return false;

        const { kind, school, ability } = query.damage;

        const f = effect.filter;

        const kindOk =
            f.kind === 'all' ||
            f.kind === kind ||
            (f.kind === 'physical' && kind !== 'magic');

        return (
            kindOk &&
            !(kind === 'magic' && f.school && school && f.school !== school) &&
            !(f.ability && ability && f.ability !== ability)
        );
    }

    if ('flags' in query)
        return effect.kind === 'flag' && query.flags.includes(effect.flag);

    return effect.kind === 'flag' && effect.flag === query.flag;
}

/** What the effect adds to the query; null when it does not answer it. */
export function modifierEntryOf(
    effect: AnyEffect,
    owner: BattleParticipant,
    meta: EntryMeta,
    { query, participants }: ModifierContext
): ModifierEntry | null {
    if (!matchesQuery(effect, query)) return null;

    if ('systemKind' in query) {
        const { ability, ...rest } = meta;

        return {
            ...rest,
            flat: 0,
            percent: 0,
            effect,
            ownerId: owner.basicInfo.id,
            ...(ability && { ability }),
        };
    }

    const staticEffect = effect as StaticEffect;

    if (staticEffect.kind === 'flag')
        return { ...meta, flat: 0, percent: 0, flag: staticEffect };

    let multiplier = 1;

    if (staticEffect.kind === 'damageBonus' && staticEffect.perMark) {
        const targetId = targetOfQuery(query);

        multiplier = targetId
            ? countMarks(
                  findParticipant(participants, targetId),
                  staticEffect.perMark,
                  owner.basicInfo.id
              )
            : 0;

        if (multiplier === 0) return null;
    }

    // a formula that changes a scale counts only once frozen, else reading the scale would ask for itself
    const onScale =
        staticEffect.kind === 'modifyStat' && staticEffect.stat === 'scale';

    const frozen = !onScale || typeof staticEffect.flat === 'number';

    const resolve = (value: Flat | { spellRoll: number }) =>
        resolveFlat(value, owner, usesScale(value) ? participants : undefined);

    const flat =
        (staticEffect.flat !== undefined && frozen
            ? resolve(staticEffect.flat)
            : 0) * multiplier;

    const percent =
        (staticEffect.percent !== undefined && !onScale
            ? resolve(staticEffect.percent)
            : 0) * multiplier;

    return {
        ...meta,
        flat,
        percent,
        ...(staticEffect.kind === 'modifyStat' &&
            'stats' in query && { stat: staticEffect.stat }),
        ...(staticEffect.kind === 'modifyStat' &&
            staticEffect.atLeast !== undefined && {
                atLeast: staticEffect.atLeast,
            }),
        ...(staticEffect.roll !== undefined && {
            roll: staticEffect.roll,
            times: multiplier,
        }),
    };
}

export const targetOfQuery = (query: ModifierQuery): string | undefined =>
    'damage' in query ? query.damage.targetId : undefined;
