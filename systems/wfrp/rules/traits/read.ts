import { AVERAGE_SIZE } from './constants';

import {
    type AnyEffect,
    castValueOr,
    resolvedAbilitiesOf,
} from '@/lib/utils/battle/kit';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import {
    isWfrpEffectKind,
    type PsychologyKind,
    TRAIT_SIZES,
    type TraitSize,
} from '@/systems/wfrp/rules/traits/kinds';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export interface TraitEntry {
    ability: ResolvedAbility;
    effect: WfrpEffect;
    index: number;
}

export function traitEntries(
    abilities: readonly ResolvedAbility[]
): TraitEntry[] {
    return abilities.flatMap((ability) =>
        ability.trigger.event !== 'passive' || ability.condition
            ? []
            : (ability.effects as readonly AnyEffect[]).flatMap(
                  (effect, index) =>
                      isWfrpEffectKind(effect.kind)
                          ? [{ ability, effect: effect as WfrpEffect, index }]
                          : []
              )
    );
}

export const traitEffects = (
    abilities: readonly ResolvedAbility[]
): WfrpEffect[] => traitEntries(abilities).map((e) => e.effect);

export const traitEffectsOf = <K extends WfrpEffect['kind']>(
    abilities: readonly ResolvedAbility[],
    kind: K
): Extract<WfrpEffect, { kind: K }>[] =>
    traitEffects(abilities).filter(
        (e): e is Extract<WfrpEffect, { kind: K }> => e.kind === kind
    );

export const psychologyOf = (
    p: BattleParticipant
): { kind: PsychologyKind; value: number }[] =>
    traitEffects(resolvedAbilitiesOf(p)).flatMap((e) =>
        e.kind === 'wfrpPsychology'
            ? [
                  {
                      kind: e.psychology,
                      value: castValueOr(e.value, p, [1, 10]),
                  },
              ]
            : []
    );

/** A Fear or Terror source that also frightens Undead despite their immunity */
export const frightensUndead = (p: BattleParticipant): boolean =>
    traitEffects(resolvedAbilitiesOf(p)).some(
        (e) =>
            e.kind === 'wfrpPsychology' && e.ignoreImmunity?.includes('undead')
    );

export const CANON_SIZES = [
    'small',
    'average',
    'large',
    'enormous',
    'monstrous',
] as const;

export type CanonSize = (typeof CANON_SIZES)[number];

/** Canon has five sizes: Tiny and Little read as Small */
export const canonSizeOf = (size: TraitSize | undefined): CanonSize =>
    size === 'tiny' || size === 'little'
        ? 'small'
        : ((size ?? AVERAGE_SIZE) as CanonSize);

export const canonSizeStep = (size: TraitSize | undefined): number =>
    CANON_SIZES.indexOf(canonSizeOf(size));

export const sizeStep = (size: TraitSize | undefined): number =>
    TRAIT_SIZES.indexOf(size ?? AVERAGE_SIZE);
