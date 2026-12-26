'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { FieldRenderer } from '@/components/abilities/fields/FieldRenderer';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useUnitsCompact } from '@/lib/hooks/units';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';

type Transform = SpellOnlyEditorProps<'transform'>['effect'];

const CAP_MODES = ['targetLevel', 'casterLevel', 'fixed'] as const;

const capMode = (cap: NonNullable<Transform['pick']>['maxCr']) =>
    typeof cap === 'number' ? 'fixed' : (cap ?? 'targetLevel');

function HpModeField({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'transform'>) {
    const { tempHp } = useAbilityComposition(useAbilityEditor().campaignId);

    if (!tempHp && !effect.hpMode) return null;

    return (
        <SpellOnlyField
            owner={{ kind: 'transform', effect, path }}
            field={{
                name: 'hpMode',
                input: 'select',
                options: ['pool', 'tempHp'],
                optional: true,
            }}
            onChange={onChange}
        />
    );
}

export function TransformEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'transform'>) {
    const t = useTranslator('editors');

    const { campaignId } = useAbilityEditor();

    const { data: units = [] } = useUnitsCompact(campaignId);

    const owner = { kind: 'transform', effect, path } as const;

    const setPick = (pick: Transform['pick']) =>
        onChange(pruneEmpty({ ...effect, pick }));

    const cap = effect.pick?.maxCr;

    const mode = capMode(cap);

    return (
        <>
            <SpellOnlyField
                owner={owner}
                field={{ name: 'unitId', input: 'unit', optional: true }}
                onChange={onChange}
            />
            <FieldRenderer
                path={`${path}.options`}
                meta={{
                    name: 'options',
                    input: 'multiselect',
                    label: t('spellEffects.fields.transform.options'),
                    options: units.map((u) => ({
                        value: u.id,
                        label: u.name,
                    })),
                }}
                value={effect.options ?? []}
                onChange={(v) =>
                    onChange(
                        pruneEmpty({
                            ...effect,
                            options:
                                Array.isArray(v) && v.length ? v : undefined,
                        })
                    )
                }
            />
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'pick.creatureType',
                    input: 'text',
                    optional: true,
                }}
                onChange={onChange}
            />
            <div className="col-span-3 min-w-0 space-y-1">
                <Label
                    htmlFor={`${path}.pick.maxCr`}
                    className="text-xs text-muted-foreground"
                >
                    {t('spellEffects.fields.transform.maxCr')}
                </Label>
                <div className="flex items-center gap-2">
                    <SelectField
                        id={`${path}.pick.maxCr`}
                        value={mode}
                        options={CAP_MODES.map((value) => ({
                            value,
                            label: t(`spellEffects.options.maxCr.${value}`),
                        }))}
                        onValueChange={(v) =>
                            setPick({
                                ...effect.pick,
                                maxCr:
                                    v === 'fixed'
                                        ? 1
                                        : v === 'targetLevel'
                                          ? undefined
                                          : (v as 'casterLevel'),
                            })
                        }
                    />
                    {mode === 'fixed' && (
                        <NumberInput
                            aria-label={t(
                                'spellEffects.fields.transform.maxCr'
                            )}
                            decimal
                            min={0}
                            emptyValue={0}
                            value={typeof cap === 'number' ? cap : 0}
                            onChange={(maxCr) =>
                                setPick({ ...effect.pick, maxCr })
                            }
                        />
                    )}
                </div>
            </div>
            <div className="col-span-3 flex items-center gap-2">
                <Switch
                    id={`${path}.perTarget`}
                    checked={!!effect.perTarget}
                    onCheckedChange={(on) =>
                        onChange(
                            pruneEmpty({
                                ...effect,
                                perTarget: on ? (true as const) : undefined,
                            })
                        )
                    }
                />
                <Label htmlFor={`${path}.perTarget`}>
                    {t('spellEffects.fields.transform.perTarget')}
                </Label>
            </div>
            <HpModeField effect={effect} path={path} onChange={onChange} />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'duration', input: 'duration' }}
                onChange={onChange}
            />
            <p className="col-span-6 text-xs text-muted-foreground">
                {t('spellEffects.hints.revertAtZero')}
            </p>
        </>
    );
}
