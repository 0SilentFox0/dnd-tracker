'use client';

import { useContext, useMemo } from 'react';

import {
    MechanicScopeContext,
    offeredInMechanic,
} from './mechanic-scope';

import { useCampaignRules } from '@/lib/hooks/campaigns';
import {
    allowedEffectKinds,
    changeEffectKind,
    statsInComposition,
} from '@/lib/utils/abilities/editor';
import { getAtPath } from '@/lib/utils/abilities/editor-paths';
import { FORMULA_VARIABLES } from '@/lib/utils/abilities/engine/core/formula/amount';
import { variableNamesOf } from '@/lib/utils/abilities/engine/core/formula/variables';
import { foreignLimits } from '@/lib/utils/abilities/limits-in-system';
import { FLAG_KEYS } from '@/lib/utils/abilities/registry/effects/flags/flags';
import {
    isEffectInComposition,
    needsTempHp,
} from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import type { FieldMeta } from '@/lib/utils/abilities/registry/fields';
import {
    needsSaves,
    needsSlots,
} from '@/lib/utils/abilities/saves-in-system';
import type {
    Effect,
    EffectKind,
    FlagKey,
    Trigger,
} from '@/lib/utils/abilities/schema';
import {
    MANEUVERS,
    STAT_KEYS,
} from '@/lib/utils/abilities/schema/kinds';
import { hasDegrees, hasSaves } from '@/lib/utils/rules/saves';
import { hasSpellSlots } from '@/lib/utils/rules/spell-slots';
import {
    type Composition,
    composition,
    moduleMetaOf,
} from '@/lib/utils/rules/systems/catalog';
import { limitOf } from '@/lib/utils/rules/systems/limits';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { isSkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { hasTempHp } from '@/lib/utils/rules/temp-hp';

const NO_LIMITS: ReadonlySet<string> = new Set();

/** Editor pickers limited to the campaign composition; without a campaign (or before rules load) everything is offered. */
export function useAbilityComposition(campaignId: string) {
    const system = useCampaignRules(campaignId).data?.system;

    const mechanic = useContext(MechanicScopeContext);

    return useMemo(() => {
        const c: Composition | null = system ? composition(system) : null;

        const tempHp = !system || hasTempHp({ system });

        const saves = !system || hasSaves({ system });

        const slots = !system || hasSpellSlots({ system });

        const degrees = !!system && hasDegrees({ system });

        const freeStrikes = !c || !!moduleMetaOf(c.base)?.freeStrikes;

        const offers = (word: string) =>
            (freeStrikes || word !== 'opportunity') &&
            (saves || !needsSaves(word)) &&
            (slots || !needsSlots(word)) &&
            (!mechanic || offeredInMechanic(word));

        const inside = (e: { kind: string; flag?: string }) =>
            (!c || isEffectInComposition(e, c, SYSTEM_EFFECT_OWNERSHIP)) &&
            (tempHp || !needsTempHp(e)) &&
            offers(e.flag ?? e.kind);

        const skills = system && ruleSystemOf({ system }).sheet?.skills;

        const ownSkills = skills?.length
            ? new Set<string>(skills.map((s) => s.id))
            : null;

        /** A skill picker offers the campaign's skills */
        const offersOption = (field: FieldMeta, value: string) =>
            offers(value) &&
            (!ownSkills ||
                !/(^|\.)skills?$/.test(field.name) ||
                !isSkillKey(value) ||
                ownSkills.has(value));

        /** A new effect whose default option means nothing here takes the first that does */
        const fitted = (effect: Effect): Effect =>
            effect.kind === 'maneuver' && !offers(effect.maneuver)
                ? {
                      ...effect,
                      maneuver: MANEUVERS.find(offers) ?? effect.maneuver,
                  }
                : effect;

        return {
            composition: c,
            tempHp,
            degrees,
            /** The range of the DC of an ability's own save */
            saveDc: limitOf(system && { system }, 'dc', { min: 1, max: 30 }),
            /** Whether the word (a field, trigger, condition or option) means anything in these rules */
            offers,
            offersKind: (kind: string) => inside({ kind }),
            fitted,
            changeKind: (...args: Parameters<typeof changeEffectKind>) =>
                fitted(changeEffectKind(...args)),
            offersField: (field: FieldMeta, effect: object) =>
                ((tempHp || !field.needsTempHp) &&
                    (degrees || !field.needsDegrees) &&
                    offers(field.name.split('.')[0])) ||
                getAtPath(effect, field.name) !== undefined,
            narrowed: (field: FieldMeta, effect: object): FieldMeta =>
                field.options?.some(
                    ({ value }) => !offersOption(field, value)
                )
                    ? {
                          ...field,
                          options: field.options.filter(
                              ({ value }) =>
                                  offersOption(field, value) ||
                                  [getAtPath(effect, field.name)]
                                      .flat()
                                      .includes(value)
                          ),
                      }
                    : field,
            kinds: (trigger: Trigger): EffectKind[] =>
                allowedEffectKinds(trigger).filter((kind) => inside({ kind })),
            flags: FLAG_KEYS.filter((flag) =>
                inside({ kind: 'flag', flag })
            ) as FlagKey[],
            stats: (c ? statsInComposition(c) : [...STAT_KEYS]).filter(offers),
            variables: (c
                ? variableNamesOf(c)
                : [...FORMULA_VARIABLES]
            ).filter(offers),
            foreignLimits: system ? foreignLimits(system) : NO_LIMITS,
        };
    }, [system, mechanic]);
}
