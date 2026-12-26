'use client';

import type { ComponentType } from 'react';

import { KindCard } from '../KindCard';
import { GrantAbilityEditor } from './GrantAbilityEditor';
import { GrantCastEditor } from './GrantCastEditor';
import { NaturalWeaponEditor } from './NaturalWeaponEditor';
import { SummonInlineEditor } from './SummonInlineEditor';
import { TransformEditor } from './TransformEditor';
import { WeaponOverrideEditor } from './WeaponOverrideEditor';

import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { NESTED_KINDS } from '@/components/spells/form/effects/EffectListEditor';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { newEffect } from '@/lib/utils/abilities/editor';
import type { Effect, EffectKind } from '@/lib/utils/abilities/schema';
import type { SpellOnlyKind } from '@/lib/utils/spells/editor/spell-only';
import {
    newSpellOnlyEffect,
    SPELL_EFFECT_TRIGGER,
} from '@/lib/utils/spells/editor/spell-only';
import type { ChooseOneOption } from '@/lib/utils/spells/model/schema';

interface ChooseOneOptionCardProps {
    effect: ChooseOneOption;
    path: string;
    actions: { onChange: (e: ChooseOneOption) => void; onRemove?: () => void };
}

type OptionKind = Extract<
    ChooseOneOption['kind'],
    | 'grantAbility'
    | 'grantCast'
    | 'summonInline'
    | 'transform'
    | 'naturalWeapon'
    | 'weaponOverride'
> &
    SpellOnlyKind;

const OPTION_EDITORS: {
    [K in OptionKind]: ComponentType<{
        effect: Extract<ChooseOneOption, { kind: K }>;
        path: string;
        onChange: (e: Extract<ChooseOneOption, { kind: K }>) => void;
    }>;
} = {
    grantAbility: GrantAbilityEditor,
    grantCast: GrantCastEditor,
    summonInline: SummonInlineEditor,
    transform: TransformEditor,
    naturalWeapon: NaturalWeaponEditor,
    weaponOverride: WeaponOverrideEditor,
};

const OPTION_KINDS = Object.keys(OPTION_EDITORS) as OptionKind[];

const isOptionKind = (k: string): k is OptionKind =>
    (OPTION_KINDS as string[]).includes(k);

export function ChooseOneOptionCard({
    effect,
    path,
    actions,
}: ChooseOneOptionCardProps) {
    const t = useTranslator('editors');

    const tr = useTranslator('abilityRegistry');

    const kindOptions = OPTION_KINDS.map((k) => ({
        value: k,
        label: t(`spellEffects.kinds.${k}`),
    }));

    const switchKind = (kind: string) =>
        actions.onChange(
            isOptionKind(kind)
                ? (newSpellOnlyEffect(kind) as ChooseOneOption)
                : (newEffect(
                      kind as EffectKind,
                      SPELL_EFFECT_TRIGGER
                  ) as ChooseOneOption)
        );

    if (!isOptionKind(effect.kind))
        return (
            <EffectCard
                effect={effect as Effect}
                trigger={SPELL_EFFECT_TRIGGER}
                path={path}
                kinds={NESTED_KINDS}
                extraKinds={kindOptions}
                actions={{
                    onChange: (e) => actions.onChange(e as ChooseOneOption),
                    onRemove: actions.onRemove,
                    onSwitchKind: switchKind,
                }}
            />
        );

    const Editor = OPTION_EDITORS[effect.kind] as ComponentType<{
        effect: ChooseOneOption;
        path: string;
        onChange: (e: ChooseOneOption) => void;
    }>;

    const options = [
        ...NESTED_KINDS.map((k) => ({
            value: k,
            label: tr(`effects.${k}.label`),
        })),
        ...kindOptions,
    ];

    return (
        <KindCard
            testId="choose-one-grant-option"
            kind={{ value: effect.kind, options, onChange: switchKind }}
            onRemove={actions.onRemove}
        >
            <div className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0">
                <Editor
                    effect={effect}
                    path={path}
                    onChange={actions.onChange}
                />
            </div>
        </KindCard>
    );
}
