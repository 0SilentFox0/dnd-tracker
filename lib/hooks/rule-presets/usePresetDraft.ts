'use client';

import { useState } from 'react';

import { useNotify } from '@/lib/hooks/common';
import type { RulesFormState } from '@/lib/hooks/rules-form';
import { useText } from '@/lib/i18n/react/use-text';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { applyPreset } from '@/lib/utils/rules/presets/apply';
import {
    offeredPresets,
    type PresetText,
    type RulePresetId,
} from '@/lib/utils/rules/presets/catalog';
import {
    applyStandard,
    type RemovedEntries,
} from '@/lib/utils/rules/presets/standard';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';

export type PresetChoice = RulePresetId | 'standard';

export interface PresetPreview {
    choice: PresetChoice;
    rules: Ruleset;
    changed: (keyof Ruleset)[];
    /** names of the scales and mechanics that leave the rules */
    removed: string[];
}

/** A preset goes into the draft only: the DM saves it as any other edit */
export function usePresetDraft(form: RulesFormState) {
    const tPresets = useTranslator('rulePresets');

    const tBuilder = useTranslator('rulesBuilder');

    const notify = useNotify();

    const show = useText();

    const [pending, setPending] = useState<PresetPreview | null>(null);

    const text: PresetText = (key) => {
        const [namespace, ...path] = key.split('.');

        return (namespace === 'rulePresets' ? tPresets : tBuilder)(
            path.join('.')
        );
    };

    const namesOf = ({ scales, mechanics }: RemovedEntries) => [
        ...scales.map((s) => show(scaleLabel(s))),
        ...mechanics.map((m) =>
            show(
                m.name ||
                    (m.ready
                        ? textRef(`rules.readyMechanics.${m.ready}.name`)
                        : m.ability.name)
            )
        ),
    ];

    // a base just picked in the draft may still be on its way
    const presets = isInstalled(form.data.system)
        ? offeredPresets(form.data).map((p) => p.id)
        : [];

    const choose = (choice: PresetChoice) => {
        const result =
            choice === 'standard'
                ? { ok: true as const, ...applyStandard(form.data) }
                : applyPreset(form.data, choice, text);

        if (!result.ok)
            return void notify(tPresets(`refused.${result.reason}`));

        if (result.changed.length === 0)
            return void notify(tPresets('unchanged'));

        setPending({
            choice,
            rules: result.rules,
            changed: result.changed,
            removed: namesOf(result.removed),
        });
    };

    const confirm = () => {
        if (!pending) return;

        const put = <K extends keyof Ruleset>(key: K) =>
            form.set(key, pending.rules[key]);

        pending.changed.forEach(put);
        setPending(null);
    };

    return {
        presets,
        pending,
        choose,
        confirm,
        cancel: () => setPending(null),
    };
}
