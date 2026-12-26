import type { Translator } from '@/lib/i18n/translate/translator';
import type {
    FieldMeta,
    LocalizedFieldMeta,
} from '@/lib/utils/abilities/registry/fields';
import { allConditionKeys } from '@/lib/utils/rules/systems/lookup';

const SET_PREFIX: Record<string, string> = {
    stat: 'stats',
    'filter.kind': 'damageFilters',
    target: 'targets',
    skill: 'options.skills',
    checkAbility: 'options.abilities',
    'escape.ability': 'options.abilities',
    'dot.tick': 'options.tick',
    'endCheck.skill': 'options.skills',
    cureSave: 'options.abilities',
};

export const optionSetKey = (field: string) =>
    SET_PREFIX[field] ?? `options.${field}`;

// the owner key (`effects.dot`, `flags.sense`, …) overrides the shared label only where the text differs
const pick = (
    own: Translator,
    ownKey: string,
    shared: Translator,
    key: string
) => (own.has(ownKey) ? own(ownKey) : shared(key));

// `flags.*` owners live in abilityEditor, the other owners in abilityRegistry
const ownerTranslator = (tr: Translator, te: Translator, owner: string) =>
    owner.startsWith('flags.') ? te : tr;

export const fieldLabel = (
    tr: Translator,
    te: Translator,
    owner: string,
    name: string,
    labelKey = name
) =>
    pick(
        ownerTranslator(tr, te, owner),
        `${owner}.fields.${name}`,
        te,
        `fields.${labelKey}`
    );

export const optionLabel = (
    tr: Translator,
    te: Translator,
    owner: string,
    field: string,
    value: string,
    keyPrefix?: string
) =>
    keyPrefix
        ? tr(`${keyPrefix}.${value}`)
        : pick(
              ownerTranslator(tr, te, owner),
              `${owner}.${optionSetKey(field)}.${value}`,
              tr,
              `${optionSetKey(field)}.${value}`
          );

// stat labels of a module system live in its own namespace and are absent outside its composition
const hasStatLabel = (
    tr: Translator,
    meta: FieldMeta | LocalizedFieldMeta,
    value: string
) =>
    optionSetKey(meta.name) !== 'stats' ||
    meta.optionsKeyPrefix !== undefined ||
    tr.has(`stats.${value}`);

export function localizeField(
    tr: Translator,
    te: Translator,
    owner: string,
    meta: FieldMeta | LocalizedFieldMeta
): LocalizedFieldMeta {
    return {
        ...meta,
        label: fieldLabel(tr, te, owner, meta.name, meta.labelKey),
        options: meta.options?.filter((o) => hasStatLabel(tr, meta, o.value)).map((o) => ({
            value: o.value,
            label: optionLabel(
                tr,
                te,
                owner,
                meta.name,
                o.value,
                meta.optionsKeyPrefix
            ),
            ...(meta.name === 'condition' && {
                group: te(
                    `optionGroups.${allConditionKeys().includes(o.value) ? 'conditionsStandard' : 'mechanicalConditions'}`
                ),
            }),
        })),
    };
}
