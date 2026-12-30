import { z } from 'zod';

import { readAction } from './define';

import 'server-only';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import type { Locale } from '@/lib/i18n/config';
import { formatText } from '@/lib/i18n/translate/text-ref';
import { getTranslator, type Translator } from '@/lib/i18n/translate/translator';
import {
    draftMechanic,
    type ProposeMechanicInput,
} from '@/lib/server/assistant/actions/mechanic-draft-build';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { ContentError } from '@/lib/server/content/errors';
import { statsInComposition } from '@/lib/utils/abilities/editor';
import { variableNamesOf } from '@/lib/utils/abilities/engine/core/formula/variables';
import { CONDITION_REGISTRY } from '@/lib/utils/abilities/registry/condition-fields';
import { EFFECT_REGISTRY } from '@/lib/utils/abilities/registry/effects';
import { FLAG_KEYS } from '@/lib/utils/abilities/registry/effects/flags/flags';
import {
    activeIds,
    isEffectInComposition,
    needsTempHp,
} from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import type { FieldMeta } from '@/lib/utils/abilities/registry/fields';
import { installedAbilityModules } from '@/lib/utils/abilities/registry/install';
import { TRIGGER_REGISTRY } from '@/lib/utils/abilities/registry/triggers';
import { needsSaves, needsSlots } from '@/lib/utils/abilities/saves-in-system';
import { CONDITION_SUBJECTS } from '@/lib/utils/abilities/schema/conditions';
import { customConditionsOf } from '@/lib/utils/rules/custom-conditions';
import {
    MAX_MECHANICS,
    mechanicLabel,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { MECHANIC_FORBIDDEN } from '@/lib/utils/rules/mechanics/mechanic-fields';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import {
    READY_MECHANIC_IDS,
    type ReadyMechanicId,
} from '@/lib/utils/rules/mechanics/ready/ids';
import { hasDegrees, hasSaves } from '@/lib/utils/rules/saves';
import {
    DEFAULT_SCALE_BOUND,
    READY_SCALES,
} from '@/lib/utils/rules/scales/ready/catalog';
import {
    MAX_SCALES,
    SCALE_APPLIES_TO,
    SCALE_COLORS,
    SCALE_KEEP,
    SCALE_RECOVERY_EVENTS,
    SCALE_THRESHOLD_WHEN,
    SCALE_VISIBILITY,
    scaleLabel,
} from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { hasSpellSlots } from '@/lib/utils/rules/spell-slots';
import { composition, moduleMetaOf } from '@/lib/utils/rules/systems/catalog';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { hasTempHp } from '@/lib/utils/rules/temp-hp';

export const MECHANIC_GUIDE_CHARS = 12_000;

const EXAMPLES = 3;

const SHOWN_OPTIONS = 12;

/** Option lists that repeat across rows are named once */
const SHORTHAND = {
    '<ability>': ABILITY_KEYS.join('|'),
    '<who>': CONDITION_SUBJECTS.join('|'),
};

const shortened = (text: string) =>
    Object.entries(SHORTHAND).reduce(
        (out, [name, options]) => out.replaceAll(options, name),
        text
    );

/** What means something in these rules and is allowed in a mechanic */
function offeredBy(rules: Ruleset) {
    const c = composition(rules.system);

    const freeStrikes = !!moduleMetaOf(c.base)?.freeStrikes;

    const word = (w: string) =>
        (freeStrikes || w !== 'opportunity') &&
        (hasSaves(rules) || !needsSaves(w)) &&
        (hasSpellSlots(rules) || !needsSlots(w)) &&
        !MECHANIC_FORBIDDEN.keys.includes(w);

    const field = (f: FieldMeta) =>
        (hasDegrees(rules) || !f.needsDegrees) && word(f.name.split('.')[0]);

    const effect = (e: { kind: string; flag?: string }) =>
        isEffectInComposition(e, c, SYSTEM_EFFECT_OWNERSHIP) &&
        (hasTempHp(rules) || !needsTempHp(e)) &&
        !MECHANIC_FORBIDDEN.kinds.includes(e.kind) &&
        word(e.flag ?? e.kind);

    const active = activeIds(c);

    const foreignEvents = new Set(
        installedAbilityModules()
            .filter(([id]) => !active.has(id))
            .flatMap(([, m]) => Object.keys(m.triggerRows ?? {}))
    );

    const event = (e: string) =>
        !MECHANIC_FORBIDDEN.events.includes(e) &&
        !foreignEvents.has(e) &&
        word(e);

    return { c, word, field, effect, event };
}

type Offered = ReturnType<typeof offeredBy>;

const fieldText = (offered: Offered, f: FieldMeta) => {
    const values = f.options
        ?.map((o) => o.value)
        .filter((v) => offered.word(v));

    const type =
        values && values.length <= SHOWN_OPTIONS ? values.join('|') : f.input;

    return `${f.name}${f.optional ? '?' : ''}:${type}`;
};

const rowText = (
    offered: Offered,
    name: string,
    fields: readonly FieldMeta[]
) => {
    const shown = fields.filter(offered.field);

    return shown.length
        ? `${name}(${shown.map((f) => fieldText(offered, f)).join(', ')})`
        : name;
};

function vocabulary(rules: Ruleset, offered: Offered) {
    const { c } = offered;

    return {
        shorthand: SHORTHAND,
        triggers: shortened(
            Object.values(TRIGGER_REGISTRY)
                .filter((d) => offered.event(d.event))
                .map((d) => rowText(offered, d.event, d.fields))
                .join('; ')
        ),
        effects: shortened(
            Object.values(EFFECT_REGISTRY)
                .filter((d) => offered.effect({ kind: d.kind }))
                .map((d) => rowText(offered, d.kind, d.fields))
                .join('; ')
        ),
        flags: FLAG_KEYS.filter((flag) =>
            offered.effect({ kind: 'flag', flag })
        ).join(', '),
        conditions: shortened(
            Object.entries(CONDITION_REGISTRY)
                .filter(([type]) => offered.word(type))
                .map(([type, d]) => rowText(offered, type, d.fields))
                .join('; ')
        ),
        conditionKeys: [
            ...ruleSystemOf(rules).conditionSet.keys,
            ...customConditionsOf(rules).map(
                (custom) => `${custom.key} (${custom.name})`
            ),
        ].join(', '),
        stats: statsInComposition(c).filter(offered.word).join(', '),
        variables: [
            ...variableNamesOf(c).filter(offered.word),
            'scale_<id>',
            'scale_<id>_chance',
        ].join(', '),
    };
}

const scaleHelp = (t: Translator, rules: Ruleset) => ({
    campaign: rules.scales.list.map((s) => ({
        id: s.id,
        name: formatText(t, scaleLabel(s)),
        min: s.min,
        max: s.max,
        start: s.start,
        ...(!s.enabled && { off: true }),
    })),
    newScale: `Only if the mechanic needs one that is not listed. All fields: id (a-z, 0-9, _), name, color (${SCALE_COLORS.join('|')}), appliesTo (${SCALE_APPLIES_TO.join('|')}), min, max, start, visibleTo (${SCALE_VISIBILITY.join('|')}), keep (${SCALE_KEEP.join('|')}), recovery [{on: ${SCALE_RECOVERY_EVENTS.join('|')}, to: "start" or a number to add}], fear (boolean), thresholds [{id, name, when: ${SCALE_THRESHOLD_WHEN.join('|')}, value, effects: standing effects without duration}]. Up to ${MAX_SCALES} scales.`,
});

function readyExample(
    t: Translator,
    rules: Ruleset,
    id: ReadyMechanicId
): ProposeMechanicInput {
    const ready = READY_MECHANICS[id];

    const built = ready.build(rules);

    const { id: _id, name: _name, ...ability } = built.ability;

    const name = formatText(t, mechanicLabel(built));

    const example: ProposeMechanicInput = {
        summary: name,
        mechanic: { name, appliesTo: built.appliesTo, ability },
    };

    if (!ready.scale || rules.scales.list.some((s) => s.ready === ready.scale))
        return example;

    const scale = READY_SCALES[ready.scale].build(DEFAULT_SCALE_BOUND);

    const { ready: _ready, enabled: _enabled, ...fields } = scale;

    return {
        ...example,
        scale: { ...fields, name: formatText(t, scaleLabel(scale)) },
    };
}

/** Ready mechanics of the catalog that this campaign would accept as they are */
async function examplesOf(
    campaignId: string,
    t: Translator,
    rules: Ruleset,
    offered: Offered
): Promise<ProposeMechanicInput[]> {
    const examples: ProposeMechanicInput[] = [];

    for (const id of READY_MECHANIC_IDS) {
        if (examples.length === EXAMPLES) break;

        const { trigger } = READY_MECHANICS[id].build(rules).ability;

        if (!offered.event(trigger.event)) continue;

        const example = readyExample(t, rules, id);

        try {
            await draftMechanic(campaignId, rules, example);
            examples.push(example);
        } catch (error) {
            if (!(error instanceof ContentError)) throw error;
        }
    }

    return examples;
}

export async function mechanicGuide(campaignId: string, locale: Locale) {
    const [rules, t] = await Promise.all([
        loadRules(campaignId),
        getTranslator(locale),
    ]);

    const offered = offeredBy(rules);

    const guide = {
        howTo: `Call propose_mechanic with {summary, mechanic: {name, appliesTo: all|heroes|units, ability}, scale?}. ability = {trigger: {event, ...fields}, condition?: {type, ...fields}, limits?: {perRound, perTurn, perBattle, cooldownRounds}, rolls?: player|auto, effects: [{kind, ...fields}]}. Do not pass ability.id or ability.name. An unknown field is an error. Rare fields: content_schema, kind "abilities". It is added switched off; the DM confirms. Up to ${MAX_MECHANICS} own mechanics.`,
        ...vocabulary(rules, offered),
        forbidden: MECHANIC_FORBIDDEN,
        scales: scaleHelp(t, rules),
        examples: await examplesOf(campaignId, t, rules, offered),
    };

    while (
        guide.examples.length > 0 &&
        JSON.stringify(guide).length > MECHANIC_GUIDE_CHARS
    )
        guide.examples.pop();

    return guide;
}

export const mechanicGuideInput = z.strictObject({});

export const MECHANIC_GUIDE_ACTION = readAction({
    id: 'rules.mechanic-guide',
    title: 'Custom mechanic guide',
    description:
        'What a new table rule may consist of in this campaign: triggers, effects, variables, scales, forbidden fields, examples. Read before rules.propose-mechanic.',
    scope: 'content:read',
    input: mechanicGuideInput,
    run: ({ campaignId, locale }) => mechanicGuide(campaignId, locale),
});
