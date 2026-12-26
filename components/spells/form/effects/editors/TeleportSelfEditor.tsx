'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/react/use-translator';

export function TeleportSelfEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'teleportSelf'>) {
    const t = useTranslator('editors');

    return (
        <>
            <p className="col-span-6 text-xs text-muted-foreground">
                {t('spellEffects.hints.teleportSelf')}
            </p>
            <SpellOnlyField
                owner={{ kind: 'teleportSelf', effect, path }}
                field={{ name: 'feet', input: 'number', optional: true }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={{ kind: 'teleportSelf', effect, path }}
                field={{ name: 'departCondition', input: 'text', optional: true }}
                onChange={onChange}
            />
            <div className="col-span-6 flex items-center gap-2">
                <Switch
                    id={`${path}.passenger`}
                    checked={!!effect.passenger}
                    onCheckedChange={(on) =>
                        onChange({
                            ...effect,
                            passenger: on ? true : undefined,
                        })
                    }
                />
                <Label htmlFor={`${path}.passenger`}>
                    {t('spellEffects.fields.teleportSelf.passenger')}
                </Label>
            </div>
        </>
    );
}
