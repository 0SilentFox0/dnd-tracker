'use client';

import { useTranslations } from 'next-intl';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

import { AbilityListEditor } from '@/components/abilities/editor/AbilityListEditor';
import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { FieldRenderer } from '@/components/abilities/fields/FieldRenderer';
import { ForeignSaveNote } from '@/components/abilities/fields/ForeignSaveNote';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';

const MARKERS = ['no_bonus_action', 'no_reaction', 'skip_action'] as const;

type GrantProps = SpellOnlyEditorProps<'grantAbility'>;

function SaveEndsField({ effect, path, onChange }: GrantProps) {
    const t = useTranslator('editors');

    const tg = useTranslations('gameTerms.abilities');

    const { offers } = useAbilityComposition(useAbilityEditor().campaignId);

    const { saveEnds } = effect;

    if (!saveEnds && !offers('saveEnds')) return null;

    return (
        <div className="col-span-3 min-w-0 space-y-1">
            <Label
                htmlFor={`${path}.saveEnds`}
                className="text-xs text-muted-foreground"
            >
                {t('spellEffects.fields.grantAbility.saveEnds')}
            </Label>
            <SelectField
                id={`${path}.saveEnds`}
                value={saveEnds?.ability ?? ''}
                options={ABILITY_KEYS.map((key) => ({
                    value: key,
                    label: tg(`${key}.label`),
                }))}
                allowNone
                noneLabel="—"
                onValueChange={(v) =>
                    onChange(
                        pruneEmpty({
                            ...effect,
                            saveEnds: v ? { ability: v } : undefined,
                        }) as typeof effect
                    )
                }
            />
            <ForeignSaveNote value={{ saveEnds }} />
        </div>
    );
}

export function GrantAbilityEditor({ effect, path, onChange }: GrantProps) {
    const { campaignId } = useAbilityEditor();

    const { offers } = useAbilityComposition(campaignId);

    const t = useTranslator('editors');

    const owner = { kind: 'grantAbility', effect, path } as const;

    const field = (
        name: string,
        input: 'toggle' | 'duration' | 'select',
        options?: readonly string[]
    ) => (
        <SpellOnlyField
            owner={owner}
            field={{ name, input, options }}
            onChange={onChange}
        />
    );

    return (
        <>
            {field('target', 'select', ['self', 'targets'])}
            {field('duration', 'duration')}
            {(offers('save') || effect.useCasterDc) &&
                field('useCasterDc', 'toggle')}
            {field('consumeOnUse', 'toggle')}
            <SaveEndsField effect={effect} path={path} onChange={onChange} />
            <FieldRenderer
                path={`${path}.markers`}
                meta={{
                    name: 'markers',
                    input: 'multiselect',
                    label: t('spellEffects.fields.grantAbility.markers'),
                    options: MARKERS.map((value) => ({
                        value,
                        label: t(`spellEffects.options.markers.${value}`),
                    })),
                }}
                value={effect.markers ?? []}
                onChange={(v) =>
                    onChange(
                        pruneEmpty({
                            ...effect,
                            markers:
                                Array.isArray(v) && v.length
                                    ? (v as typeof MARKERS[number][])
                                    : undefined,
                        })
                    )
                }
            />
            <div className="col-span-6">
                <AbilityListEditor
                    display={{ single: true }}
                    campaignId={campaignId}
                    value={[effect.ability]}
                    onChange={(list) =>
                        onChange({
                            ...effect,
                            ability: list[0] ?? effect.ability,
                        })
                    }
                />
            </div>
        </>
    );
}
