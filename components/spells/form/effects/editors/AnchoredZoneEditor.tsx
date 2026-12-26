'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';
import { ZoneTriggerEditor } from '../ZoneTriggerEditor';

import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { pruneEmpty } from '@/lib/utils/spells/editor/spell-only';

export function AnchoredZoneEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'anchoredZone'>) {
    const t = useTranslator('editors');

    const owner = { kind: 'anchoredZone', effect, path } as const;

    return (
        <>
            <SpellOnlyField
                owner={owner}
                field={{ name: 'radiusFeet', input: 'number' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'side',
                    input: 'select',
                    options: ['enemies', 'allies', 'all'],
                }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'duration', input: 'duration' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'excludeBearer', input: 'toggle' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'endsWhenStartOutside', input: 'toggle' }}
                onChange={onChange}
            />
            <div className="col-span-6 flex items-center gap-2">
                <Switch
                    id={`${path}.suppress`}
                    checked={effect.suppress === 'magic'}
                    onCheckedChange={(on) =>
                        onChange(
                            pruneEmpty({
                                ...effect,
                                suppress: on ? ('magic' as const) : undefined,
                            })
                        )
                    }
                />
                <Label htmlFor={`${path}.suppress`}>
                    {t('spellEffects.fields.anchoredZone.suppress')}
                </Label>
            </div>
            <ZoneTriggerEditor
                value={effect.onEnter}
                path={`${path}.onEnter`}
                label={t('spellEffects.fields.anchoredZone.onEnter')}
                onChange={(onEnter) => onChange({ ...effect, onEnter })}
            />
            <ZoneTriggerEditor
                value={effect.onTurnStart}
                path={`${path}.onTurnStart`}
                label={t('spellEffects.fields.anchoredZone.onTurnStart')}
                onChange={(onTurnStart) => onChange({ ...effect, onTurnStart })}
            />
            <ZoneTriggerEditor
                value={effect.onTurnEnd}
                path={`${path}.onTurnEnd`}
                label={t('spellEffects.fields.anchoredZone.onTurnEnd')}
                onChange={(onTurnEnd) => onChange({ ...effect, onTurnEnd })}
            />
        </>
    );
}
