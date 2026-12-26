'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { ChooseOneOptionCard } from './ChooseOneOptionCard';

import { useFieldErrors } from '@/components/abilities/editor/editor-context';
import { FieldErrors } from '@/components/abilities/editor/FieldErrors';
import { NestedEffectsEditor } from '@/components/abilities/editor/NestedEffectsEditor';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { newEffect } from '@/lib/utils/abilities/editor';
import { SPELL_EFFECT_TRIGGER } from '@/lib/utils/spells/editor/spell-only';
import type { ChooseOneOption } from '@/lib/utils/spells/model/schema';

export function ChooseOneEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'chooseOne'>) {
    const t = useTranslator('editors');

    const errors = useFieldErrors(`${path}.options`);

    return (
        <>
            <NestedEffectsEditor<ChooseOneOption>
                effects={effect.options}
                path={`${path}.options`}
                limits={{ min: 2, max: 7 }}
                labels={{
                    heading: t('spellEffects.nested.chooseOneHeading'),
                    add: t('spellEffects.nested.chooseOneAdd'),
                }}
                create={() =>
                    newEffect('heal', SPELL_EFFECT_TRIGGER) as ChooseOneOption
                }
                onChange={(options) => onChange({ ...effect, options })}
                renderCard={(card) => <ChooseOneOptionCard {...card} />}
            />
            <div className="col-span-6">
                <FieldErrors errors={errors} />
            </div>
        </>
    );
}
