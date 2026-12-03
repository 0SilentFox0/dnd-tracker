import type { TransformEffect } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

export interface FormCandidate {
    id: string;
    cr?: number | null;
    creatureType?: string | null;
}

export function formLimit(
    effect: TransformEffect,
    caster: BattleParticipant,
    target: BattleParticipant
): number {
    const max = effect.pick?.maxCr;

    if (typeof max === 'number') return max;

    if (max === 'casterLevel') return caster.abilities.level;

    return target.abilities.cr ?? target.abilities.level;
}

export function formAllowed(
    effect: TransformEffect,
    form: FormCandidate,
    caster: BattleParticipant,
    target: BattleParticipant
): boolean {
    if (effect.unitId) return form.id === effect.unitId;

    if (effect.options) return effect.options.includes(form.id);

    const { pick } = effect;

    if (!pick) return true;

    const typeOk =
        !pick.creatureType ||
        form.creatureType?.toLowerCase() === pick.creatureType.toLowerCase();

    return typeOk && (form.cr ?? 0) <= formLimit(effect, caster, target);
}

export function formsAllowedForAll<T extends FormCandidate>(
    effect: TransformEffect,
    forms: readonly T[],
    caster: BattleParticipant,
    targets: readonly BattleParticipant[]
): T[] {
    return forms.filter((f) =>
        targets.every((t) => formAllowed(effect, f, caster, t))
    );
}

export function formFor(
    effect: TransformEffect,
    targetId: string,
    picked: { pickedId?: string; pickedIds?: Record<string, string> }
): string | undefined {
    if (effect.perTarget) return picked.pickedIds?.[targetId];

    return effect.unitId ?? picked.pickedId;
}
