'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { GrantAbilityEditor } from './GrantAbilityEditor';
import { GrantCastEditor } from './GrantCastEditor';
import { NaturalWeaponEditor } from './NaturalWeaponEditor';
import { SummonInlineEditor } from './SummonInlineEditor';
import { TransformEditor } from './TransformEditor';
import { WeaponOverrideEditor } from './WeaponOverrideEditor';

import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { NESTED_KINDS } from '@/components/spells/form/effects/EffectListEditor';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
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

    const ta = useTranslations('abilities.effect');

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
        <div
            className="space-y-2 rounded-lg border bg-muted/30 p-2"
            data-testid="choose-one-grant-option"
        >
            <div className="flex items-start gap-2">
                <div className="flex-1">
                    <SelectField
                        aria-label={ta('kind')}
                        value={effect.kind}
                        options={options}
                        onValueChange={switchKind}
                    />
                </div>
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={actions.onRemove}
                    disabled={!actions.onRemove}
                    aria-label={t('spellEffects.delete')}
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>
            <div className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0">
                <Editor
                    effect={effect}
                    path={path}
                    onChange={actions.onChange}
                />
            </div>
        </div>
    );
}
