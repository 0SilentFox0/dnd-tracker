'use client';

import { useTranslations } from 'next-intl';

import type { SpellOnlyEditorProps } from '../../spell-only-types';
import { SpellOnlyField } from '../../SpellOnlyField';
import { ZoneTriggerEditor } from '../../ZoneTriggerEditor';

import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export function SummonAuraFields({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'summonInline'>) {
    const t = useTranslations('editors.spellEffects.fields.summonInline');

    const { aura } = effect;

    const owner = { kind: 'summonInline', effect, path } as const;

    return (
        <>
            <div className="col-span-6 flex items-center gap-2">
                <Switch
                    id={`${path}.aura.on`}
                    checked={!!aura}
                    onCheckedChange={(on) =>
                        onChange({
                            ...effect,
                            aura: on
                                ? { radiusFeet: 10, side: 'enemies' }
                                : undefined,
                        })
                    }
                />
                <Label htmlFor={`${path}.aura.on`}>{t('auraToggle')}</Label>
            </div>
            {aura && (
                <>
                    <SpellOnlyField
                        owner={owner}
                        field={{ name: 'aura.radiusFeet', input: 'number' }}
                        onChange={onChange}
                    />
                    <SpellOnlyField
                        owner={owner}
                        field={{
                            name: 'aura.side',
                            input: 'select',
                            options: ['enemies', 'allies', 'all'],
                        }}
                        onChange={onChange}
                    />
                    <ZoneTriggerEditor
                        value={aura.onEnter}
                        path={`${path}.aura.onEnter`}
                        label={t('aura.onEnter')}
                        onChange={(onEnter) =>
                            onChange({ ...effect, aura: { ...aura, onEnter } })
                        }
                    />
                    <ZoneTriggerEditor
                        value={aura.onTurnStart}
                        path={`${path}.aura.onTurnStart`}
                        label={t('aura.onTurnStart')}
                        onChange={(onTurnStart) =>
                            onChange({
                                ...effect,
                                aura: { ...aura, onTurnStart },
                            })
                        }
                    />
                    <ZoneTriggerEditor
                        value={aura.onTurnEnd}
                        path={`${path}.aura.onTurnEnd`}
                        label={t('aura.onTurnEnd')}
                        onChange={(onTurnEnd) =>
                            onChange({
                                ...effect,
                                aura: { ...aura, onTurnEnd },
                            })
                        }
                    />
                </>
            )}
        </>
    );
}
