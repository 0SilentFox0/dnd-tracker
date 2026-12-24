'use client';

import { useTranslations } from 'next-intl';

import type { SpellOnlyEditorProps } from '../../spell-only-types';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

const DEFAULT_STAT = 10;

interface DerivedStatFieldProps {
    id: string;
    label: string;
    derived: { id: string; label: string; onChange: (on: boolean) => void };
    /** Null = the stat is derived, there is no number to edit */
    value: number | null;
    onChange: (value: number) => void;
}

function DerivedStatField({
    id,
    label,
    derived,
    value,
    onChange,
}: DerivedStatFieldProps) {
    return (
        <div className="col-span-3 space-y-1">
            <Label htmlFor={id} className="text-xs text-muted-foreground">
                {label}
            </Label>
            <div className="flex items-center gap-2">
                <Switch
                    id={derived.id}
                    aria-label={derived.label}
                    checked={value === null}
                    onCheckedChange={derived.onChange}
                />
                <span className="text-xs">{derived.label}</span>
                {value !== null && (
                    <Input
                        id={id}
                        type="number"
                        value={value}
                        onChange={(e) =>
                            onChange(
                                e.target.value === ''
                                    ? DEFAULT_STAT
                                    : Number(e.target.value)
                            )
                        }
                    />
                )}
            </div>
        </div>
    );
}

export function SummonStatFields({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'summonInline'>) {
    const t = useTranslations('editors.spellEffects.fields.summonInline');

    return (
        <>
            <DerivedStatField
                id={`${path}.ac`}
                label={t('ac')}
                derived={{
                    id: `${path}.ac.spellDc`,
                    label: t('acSpellDc'),
                    onChange: (on) =>
                        onChange({
                            ...effect,
                            ac: on ? 'spellDc' : DEFAULT_STAT,
                        }),
                }}
                value={effect.ac === 'spellDc' ? null : effect.ac}
                onChange={(ac) => onChange({ ...effect, ac })}
            />
            <DerivedStatField
                id={`${path}.hp`}
                label={t('hp')}
                derived={{
                    id: `${path}.hp.item`,
                    label: t('hpItem'),
                    onChange: (on) =>
                        onChange({ ...effect, hp: on ? null : DEFAULT_STAT }),
                }}
                value={effect.hp}
                onChange={(hp) => onChange({ ...effect, hp })}
            />
        </>
    );
}
