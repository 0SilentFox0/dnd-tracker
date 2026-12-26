'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';
import { SummonAttacks } from './summon/SummonAttacks';
import { SummonAuraFields } from './summon/SummonAuraFields';
import { SummonStatFields } from './summon/SummonStatFields';

import { AbilityListEditor } from '@/components/abilities/editor/AbilityListEditor';
import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';
import { SUMMON_INLINE_SIZES } from '@/lib/utils/spells/model/schema';

const SCALING_FIELDS = [
    'hp',
    'ac',
    'attackBonus',
    'damage',
    'attacks',
] as const;

export function SummonInlineEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'summonInline'>) {
    const t = useTranslator('editors');

    const { campaignId } = useAbilityEditor();

    const owner = { kind: 'summonInline', effect, path } as const;

    const part = { effect, path, onChange };

    return (
        <>
            <SpellOnlyField
                owner={owner}
                field={{ name: 'name', input: 'text' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'size',
                    input: 'select',
                    options: SUMMON_INLINE_SIZES,
                }}
                onChange={onChange}
            />
            {typeof effect.count === 'number' && (
                <SpellOnlyField
                    owner={owner}
                    field={{ name: 'count', input: 'number' }}
                    onChange={onChange}
                />
            )}
            <SpellOnlyField
                owner={owner}
                field={{ name: 'upcastEvery', input: 'number' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'upcastCount', input: 'number' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'speed', input: 'number' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'duration', input: 'duration' }}
                onChange={onChange}
            />
            <SummonStatFields {...part} />
            <SummonAttacks {...part} />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'multiattack', input: 'number', optional: true }}
                onChange={onChange}
            />
            <div className="col-span-6">
                <AbilityListEditor
                    campaignId={campaignId}
                    value={effect.abilities ?? []}
                    onChange={(list) =>
                        onChange(
                            pruneEmpty({
                                ...effect,
                                abilities: list.length ? list : undefined,
                            })
                        )
                    }
                />
            </div>
            <div className="col-span-6 space-y-1">
                <p className="text-xs font-medium">
                    {t('spellEffects.fields.summonInline.scalingHeading')}
                </p>
                <p className="text-xs text-muted-foreground">
                    {t('spellEffects.hints.summonScaling')}
                </p>
            </div>
            {SCALING_FIELDS.map((name) => (
                <SpellOnlyField
                    key={name}
                    owner={owner}
                    field={{
                        name: `scaling.${name}`,
                        input: 'text',
                        optional: true,
                    }}
                    onChange={onChange}
                />
            ))}
            <SummonAuraFields {...part} />
        </>
    );
}
