'use client';

import { useTranslations } from 'next-intl';

import { InlineAttackFields } from '../../InlineAttackFields';
import type { SpellOnlyEditorProps } from '../../spell-only-types';

import { Button } from '@/components/ui/button';

type InlineAttack = NonNullable<
    SpellOnlyEditorProps<'summonInline'>['effect']['attacks']
>[number];

const NEW_ATTACK: InlineAttack = {
    name: 'N',
    attackBonus: 4,
    damageDice: '1d6',
    damageType: 'bludgeoning',
};

const MAX_ATTACKS = 6;

export function SummonAttacks({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'summonInline'>) {
    const t = useTranslations('editors.spellEffects.fields.summonInline');

    const { attacks = [] } = effect;

    const setAttack = (i: number, patch: Partial<InlineAttack>) => {
        const next = attacks.map((a, idx) =>
            idx === i ? { ...a, ...patch } : a
        );

        onChange({ ...effect, attacks: next });
    };

    const removeAttack = (i: number) => {
        const next = attacks.filter((_, idx) => idx !== i);

        onChange({ ...effect, attacks: next.length ? next : undefined });
    };

    return (
        <div className="col-span-6 space-y-2">
            <p className="text-xs font-medium">{t('attacks')}</p>
            {attacks.map((a, i) => (
                <InlineAttackFields
                    key={i}
                    attack={a}
                    path={`${path}.attacks.${i}`}
                    onPatch={(patch) => setAttack(i, patch)}
                    onRemove={() => removeAttack(i)}
                />
            ))}
            {attacks.length < MAX_ATTACKS && (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                        onChange({
                            ...effect,
                            attacks: [...attacks, { ...NEW_ATTACK }],
                        })
                    }
                >
                    {t('addAttack')}
                </Button>
            )}
        </div>
    );
}
