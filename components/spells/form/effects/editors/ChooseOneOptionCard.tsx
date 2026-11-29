'use client';

import { X } from 'lucide-react';

import { GrantAbilityEditor } from './GrantAbilityEditor';

import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { NESTED_KINDS } from '@/components/spells/form/effects/EffectListEditor';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import { newEffect } from '@/lib/utils/abilities/editor';
import type { Effect, EffectKind } from '@/lib/utils/abilities/schema';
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

const GRANT = 'grantAbility';

export function ChooseOneOptionCard({
    effect,
    path,
    actions,
}: ChooseOneOptionCardProps) {
    const t = useTranslator('editors');

    const tr = useTranslator('abilityRegistry');

    const grantOption = {
        value: GRANT,
        label: t(`spellEffects.kinds.${GRANT}`),
    };

    const switchKind = (kind: string) =>
        actions.onChange(
            kind === GRANT
                ? (newSpellOnlyEffect(GRANT) as ChooseOneOption)
                : (newEffect(
                      kind as EffectKind,
                      SPELL_EFFECT_TRIGGER
                  ) as ChooseOneOption)
        );

    if (effect.kind !== GRANT)
        return (
            <EffectCard
                effect={effect as Effect}
                trigger={SPELL_EFFECT_TRIGGER}
                path={path}
                kinds={NESTED_KINDS}
                extraKinds={[grantOption]}
                actions={{
                    onChange: (e) => actions.onChange(e as ChooseOneOption),
                    onRemove: actions.onRemove,
                    onSwitchKind: switchKind,
                }}
            />
        );

    const options = [
        ...NESTED_KINDS.map((k) => ({
            value: k,
            label: tr(`effects.${k}.label`),
        })),
        grantOption,
    ];

    return (
        <div
            className="space-y-2 rounded-lg border bg-muted/30 p-2"
            data-testid="choose-one-grant-option"
        >
            <div className="flex items-start gap-2">
                <div className="flex-1">
                    <SelectField
                        value={GRANT}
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
                <GrantAbilityEditor
                    effect={effect}
                    path={path}
                    onChange={actions.onChange}
                />
            </div>
        </div>
    );
}
