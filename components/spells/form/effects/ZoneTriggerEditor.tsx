'use client';

import { EffectListEditor } from './EffectListEditor';

import {
    useAbilityEditor,
    useFieldErrors,
} from '@/components/abilities/editor/editor-context';
import { FieldErrors } from '@/components/abilities/editor/FieldErrors';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { useRuleSystem } from '@/lib/hooks/systems';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { NonRandomEffect } from '@/lib/utils/abilities/schema/effects';
import type { ZoneEffect, ZoneTrigger } from '@/lib/utils/spells/model/schema';

type Check = 'none' | 'save' | 'attack' | 'systemTest';

const CHECKS: Check[] = ['none', 'save', 'attack'];

interface ZoneTriggerEditorProps {
    value?: ZoneTrigger;
    onChange: (value?: ZoneTrigger) => void;
    path: string;
    label: string;
    allowPull?: boolean;
}

const checkOf = (v: ZoneTrigger): Check =>
    v.save ? 'save' : v.attack ? 'attack' : v.systemTest ? 'systemTest' : 'none';

export function ZoneTriggerEditor({
    value,
    onChange,
    path,
    label,
    allowPull = false,
}: ZoneTriggerEditorProps) {
    const t = useTranslator('editors');

    const tc = useTranslator();

    const errors = useFieldErrors(path);

    const { campaignId } = useAbilityEditor();

    const hasTests = !!useRuleSystem({ campaignId }).system?.magic.tested
        ?.resistTest;

    const checks = hasTests ? [...CHECKS, 'systemTest' as const] : CHECKS;

    const withCheck = (
        v: ZoneTrigger,
        check: Check,
        ability: AbilityKey = v.save?.ability ?? 'dexterity'
    ): ZoneTrigger => {
        const { save: _save, attack: _attack, systemTest: _test, ...rest } = v;

        return {
            ...rest,
            ...(check === 'systemTest' && {
                systemTest: v.systemTest ?? { test: '' },
            }),
            ...(check === 'save' && { save: { ability } }),
            ...(check === 'attack' && { attack: 'spell' as const }),
        };
    };

    return (
        <div className="col-span-6 space-y-2 rounded-lg border border-dashed p-2">
            <div className="flex items-center gap-2">
                <Switch
                    id={`${path}.on`}
                    checked={!!value}
                    onCheckedChange={(on) =>
                        onChange(on ? { effects: [] } : undefined)
                    }
                />
                <Label htmlFor={`${path}.on`}>{label}</Label>
            </div>
            {value && (
                <>
                    <div className="grid grid-cols-2 gap-2 [&>*]:min-w-0">
                        <div>
                            <Label
                                htmlFor={`${path}.check`}
                                className="text-xs text-muted-foreground"
                            >
                                {t('spellEffects.zone.check')}
                            </Label>
                            <SelectField
                                id={`${path}.check`}
                                value={checkOf(value)}
                                options={checks.map((c) => ({
                                    value: c,
                                    label: t(`spellEffects.zone.checks.${c}`),
                                }))}
                                onValueChange={(c) =>
                                    onChange(withCheck(value, c as Check))
                                }
                            />
                        </div>
                        {value.save && (
                            <div>
                                <Label
                                    htmlFor={`${path}.ability`}
                                    className="text-xs text-muted-foreground"
                                >
                                    {t('spellEffects.zone.ability')}
                                </Label>
                                <SelectField
                                    id={`${path}.ability`}
                                    value={value.save.ability}
                                    options={ABILITY_KEYS.map((k) => ({
                                        value: k,
                                        label: tc(
                                            `common.abilities.${k}.label`
                                        ),
                                    }))}
                                    onValueChange={(a) =>
                                        onChange(
                                            withCheck(
                                                value,
                                                'save',
                                                a as AbilityKey
                                            )
                                        )
                                    }
                                />
                            </div>
                        )}
                    </div>
                    {value.systemTest && (
                        <div className="grid grid-cols-2 gap-2 [&>*]:min-w-0">
                            <div>
                                <Label
                                    htmlFor={`${path}.test`}
                                    className="text-xs text-muted-foreground"
                                >
                                    {t('spellEffects.zone.test')}
                                </Label>
                                <Input
                                    id={`${path}.test`}
                                    value={value.systemTest.test}
                                    onChange={(e) =>
                                        onChange({
                                            ...value,
                                            systemTest: {
                                                ...value.systemTest,
                                                test: e.target.value,
                                            },
                                        })
                                    }
                                />
                            </div>
                            <div>
                                <Label
                                    htmlFor={`${path}.difficulty`}
                                    className="text-xs text-muted-foreground"
                                >
                                    {t('spellEffects.zone.testDifficulty')}
                                </Label>
                                <Input
                                    id={`${path}.difficulty`}
                                    value={value.systemTest.difficulty ?? ''}
                                    onChange={(e) =>
                                        onChange({
                                            ...value,
                                            systemTest: {
                                                test: value.systemTest?.test ?? '',
                                                ...(e.target.value && {
                                                    difficulty: e.target.value,
                                                }),
                                            },
                                        })
                                    }
                                />
                            </div>
                        </div>
                    )}
                    {allowPull && (
                        <div className="flex items-center gap-2">
                            <Switch
                                id={`${path}.pull`}
                                checked={value.pull === 'centre'}
                                onCheckedChange={(on) =>
                                    onChange({
                                        ...value,
                                        pull: on ? 'centre' : undefined,
                                    })
                                }
                            />
                            <Label htmlFor={`${path}.pull`}>
                                {t('spellEffects.zone.pull')}
                            </Label>
                        </div>
                    )}
                    <EffectListEditor
                        effects={value.effects as NonRandomEffect[]}
                        path={`${path}.effects`}
                        allowWhen
                        limits={{ min: 0, max: 4 }}
                        labels={{
                            heading: t('spellEffects.zone.effects'),
                            add: t('spellEffects.zone.addEffect'),
                        }}
                        onChange={(effects) =>
                            onChange({ ...value, effects: effects as ZoneEffect[] })
                        }
                    />
                </>
            )}
            <FieldErrors errors={errors} />
        </div>
    );
}
