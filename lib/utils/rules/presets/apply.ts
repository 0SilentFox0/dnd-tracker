import {
    offeredPresets,
    type PresetSections,
    type PresetText,
    RULE_PRESETS,
    type RulePresetId,
} from './catalog';
import { type RemovedEntries, removedEntries } from './standard';

import {
    jsonEqual,
    stableStringify,
} from '@/lib/utils/common/records/stable-stringify';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import {
    type CustomMechanic,
    MAX_MECHANICS,
    ownMechanics,
    withFreshId,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import { MAX_SCALES } from '@/lib/utils/rules/scales/constants';
import { freeScaleId } from '@/lib/utils/rules/scales/free-id';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { mapScaleRefs } from '@/lib/utils/rules/share/rename-scale';

export type ApplyPresetResult =
    | {
          ok: true;
          rules: Ruleset;
          changed: (keyof PresetSections)[];
          removed: RemovedEntries;
      }
    | { ok: false; reason: 'tooManyMechanics' | 'tooManyScales' };

const SECTIONS = [
    'actionBudgets',
    'magicLayers',
    'scales',
    'customMechanics',
] as const;

/** A scale a preset added under a taken id is still its scale */
const baseScaleId = (id: string) => id.replace(/_\d+$/, '');

/** The names, translated on build, are compared apart from the shape */
const scaleShape = ({
    id: _id,
    name: _name,
    description: _description,
    enabled: _enabled,
    thresholds,
    ...rest
}: Scale) =>
    stableStringify({
        ...rest,
        thresholds: thresholds.map(({ name: _n, ...t }) => t),
    });

const mechanicShape = ({
    id: _id,
    name: _name,
    enabled: _enabled,
    ability,
    ...rest
}: CustomMechanic) => {
    const { id: _abilityId, name: _abilityName, ...body } = ability;

    return stableStringify(
        mapScaleRefs({ ...rest, ability: body }, baseScaleId)
    );
};

const isSameMechanic = (current: CustomMechanic, own: CustomMechanic) =>
    own.ready
        ? current.ready === own.ready
        : !current.ready && current.id === own.id;

/** The entry a preset puts in this place, edited or not */
const holdsMechanic = (current: CustomMechanic, other: CustomMechanic) =>
    other.ready
        ? current.ready === other.ready
        : !current.ready && current.id.replace(/-\d+$/, '') === other.id;

const holdsScale = (current: Scale, other: Scale) =>
    other.ready
        ? current.ready === other.ready
        : !current.ready && baseScaleId(current.id) === other.id;

/** As the preset added it: not renamed, switched off or edited */
const isUntouchedMechanic = (current: CustomMechanic, other: CustomMechanic) =>
    holdsMechanic(current, other) &&
    current.enabled &&
    current.name === other.name &&
    mechanicShape(current) === mechanicShape(other);

const isUntouchedScale = (current: Scale, other: Scale) =>
    holdsScale(current, other) &&
    current.enabled &&
    current.name === other.name &&
    scaleShape(current) === scaleShape(other);

/** Applied: all its entries are there. A lone one could be the DM's, so the preset's sections must match too */
function isApplied(rules: Ruleset, built: Partial<PresetSections>) {
    const scales = built.scales?.list ?? [];

    const mechanics = built.customMechanics?.list ?? [];

    const present =
        scales.every((own) =>
            rules.scales.list.some((s) => holdsScale(s, own))
        ) &&
        mechanics.every((own) =>
            rules.customMechanics.list.some((m) => holdsMechanic(m, own))
        );

    return (
        present &&
        (scales.length + mechanics.length !== 1 ||
            (jsonEqual(
                built.actionBudgets ?? ACTION_BUDGETS_DEFAULTS,
                rules.actionBudgets
            ) &&
                jsonEqual(
                    built.magicLayers ?? MAGIC_LAYERS_DEFAULTS,
                    rules.magicLayers
                )))
    );
}

/** The scales and mechanics of the rules that an applied preset of `others` added and nobody changed */
export function leftovers(
    rules: Ruleset,
    others: Partial<PresetSections>[]
): RemovedEntries {
    const applied = others.filter((built) => isApplied(rules, built));

    const scales = applied.flatMap((o) => o.scales?.list ?? []);

    const mechanics = applied.flatMap((o) => o.customMechanics?.list ?? []);

    return {
        scales: rules.scales.list.filter((s) =>
            scales.some((other) => isUntouchedScale(s, other))
        ),
        mechanics: rules.customMechanics.list.filter((m) =>
            mechanics.some((other) => isUntouchedMechanic(m, other))
        ),
    };
}

const withMarks = <S extends { seeded?: T[] }, T>(
    section: S,
    marks: (T | undefined)[]
): S => {
    const added = marks.filter((m): m is T => m !== undefined);

    return added.length
        ? {
              ...section,
              seeded: [...new Set([...(section.seeded ?? []), ...added])],
          }
        : section;
};

function withEntries(
    rules: Ruleset,
    id: RulePresetId,
    built: Partial<PresetSections>,
    t: PresetText
): Pick<Ruleset, 'scales' | 'customMechanics'> {
    const ownList = built.customMechanics?.list ?? [];

    const ownScales = built.scales?.list ?? [];

    const left = leftovers(
        rules,
        offeredPresets(rules)
            .filter((p) => p.id !== id)
            .map((p) => p.build(rules, t))
    );

    const present = ownList.map((own) =>
        rules.customMechanics.list.find((m) => isSameMechanic(m, own))
    );

    const presentScales = ownScales.map((own) =>
        rules.scales.list.find((s) =>
            own.ready
                ? s.ready === own.ready
                : !s.ready &&
                  baseScaleId(s.id) === own.id &&
                  (scaleShape(s) === scaleShape(own) ||
                      present.some((m) => m && scaleIdsOf(m.ability).has(s.id)))
        )
    );

    const mechanics = rules.customMechanics.list.filter(
        (m) => present.includes(m) || !left.mechanics.includes(m)
    );

    const scales = rules.scales.list.filter(
        (s) =>
            presentScales.includes(s) ||
            // a scale a remaining mechanic reads stays with it
            mechanics.some((m) => scaleIdsOf(m.ability).has(s.id)) ||
            !left.scales.includes(s)
    );

    const taken = new Set(scales.map((s) => s.id));

    const renamed = new Map<string, string>();

    const nextScales = scales.map((s) =>
        presentScales.includes(s) && !s.enabled ? { ...s, enabled: true } : s
    );

    ownScales.forEach((own, i) => {
        const at = presentScales[i];

        const scaleId = at?.id ?? freeScaleId(own.id, taken);

        renamed.set(own.id, scaleId);
        taken.add(scaleId);

        if (!at) nextScales.push({ ...own, id: scaleId });
    });

    const nextMechanics = mechanics.map((m) =>
        present.includes(m) && !m.enabled ? { ...m, enabled: true } : m
    );

    ownList.forEach((own, i) => {
        if (present[i]) return;

        const moved = mapScaleRefs(own, (ref) => renamed.get(ref) ?? ref);

        nextMechanics.push(
            withFreshId(moved, new Set(nextMechanics.map((m) => m.id)))
        );
    });

    return {
        scales: withMarks(
            { ...rules.scales, list: nextScales },
            ownScales.map((s) => s.ready)
        ),
        customMechanics: withMarks(
            { ...rules.customMechanics, list: nextMechanics },
            ownList.map((m) => m.ready)
        ),
    };
}

/** The caller asks `offeredPresets` first: a preset the system lacks cannot be built */
export function applyPreset(
    rules: Ruleset,
    id: RulePresetId,
    t: PresetText
): ApplyPresetResult {
    const built = RULE_PRESETS[id].build(rules, t);

    const { scales, customMechanics } = withEntries(rules, id, built, t);

    if (ownMechanics(customMechanics.list).length > MAX_MECHANICS)
        return { ok: false, reason: 'tooManyMechanics' };

    if (scales.list.filter((s) => !s.ready).length > MAX_SCALES)
        return { ok: false, reason: 'tooManyScales' };

    const next: Ruleset = {
        ...rules,
        actionBudgets: built.actionBudgets ?? ACTION_BUDGETS_DEFAULTS,
        magicLayers: built.magicLayers ?? MAGIC_LAYERS_DEFAULTS,
        scales,
        customMechanics,
    };

    return {
        ok: true,
        rules: next,
        removed: removedEntries(rules, next),
        changed: SECTIONS.filter((s) => !jsonEqual(rules[s], next[s])),
    };
}
