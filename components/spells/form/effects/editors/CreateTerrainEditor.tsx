'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';
import { TerrainSegmentEditor } from './TerrainSegmentEditor';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    DEFAULT_SEGMENT,
    patchTerrain,
    setTerrainCover,
    TERRAIN_COVERS,
    terrainCover,
} from '@/lib/utils/spells/editor/zone-fields';

export function CreateTerrainEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'createTerrain'>) {
    const t = useTranslator('editors');

    const f = (key: string) => t(`spellEffects.fields.createTerrain.${key}`);

    const owner = { kind: 'createTerrain', effect, path } as const;

    return (
        <>
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'terrain',
                    input: 'select',
                    options: ['wall', 'difficult'],
                }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{
                    name: 'shape',
                    input: 'select',
                    options: ['cell', 'line', 'ring', 'dome'],
                }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'cells', input: 'number' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'rounds', input: 'number' }}
                onChange={onChange}
            />
            {(effect.shape === 'ring' || effect.shape === 'dome') && (
                <SpellOnlyField
                    owner={owner}
                    field={{ name: 'radiusFeet', input: 'number' }}
                    onChange={onChange}
                />
            )}
            <div className="col-span-6 flex items-center gap-2">
                <Switch
                    id={`${path}.blocksSight`}
                    checked={effect.blocksSight !== false}
                    onCheckedChange={(on) =>
                        onChange(
                            patchTerrain(effect, {
                                blocksSight: on ? undefined : false,
                            })
                        )
                    }
                />
                <Label htmlFor={`${path}.blocksSight`}>
                    {f('blocksSight')}
                </Label>
            </div>
            <div className="col-span-6 flex items-center gap-2">
                <Switch
                    id={`${path}.blocksFire`}
                    checked={!!effect.blocksFire}
                    onCheckedChange={(on) =>
                        onChange(
                            patchTerrain(effect, {
                                blocksFire: on ? true : undefined,
                            })
                        )
                    }
                />
                <Label htmlFor={`${path}.blocksFire`}>{f('blocksFire')}</Label>
            </div>
            <div className="col-span-6">
                <Label htmlFor={`${path}.cover`}>{f('cover')}</Label>
                <SelectField
                    id={`${path}.cover`}
                    value={terrainCover(effect)}
                    options={TERRAIN_COVERS.map((c) => ({
                        value: c,
                        label: t(`spellEffects.options.cover.${c}`),
                    }))}
                    onValueChange={(c) =>
                        onChange(
                            setTerrainCover(
                                effect,
                                c as (typeof TERRAIN_COVERS)[number]
                            )
                        )
                    }
                />
            </div>
            <div className="col-span-6 flex items-center gap-2">
                <Switch
                    id={`${path}.segment`}
                    checked={!!effect.segment}
                    onCheckedChange={(on) =>
                        onChange(
                            patchTerrain(effect, {
                                segment: on ? DEFAULT_SEGMENT : undefined,
                            })
                        )
                    }
                />
                <Label htmlFor={`${path}.segment`}>{f('segment')}</Label>
            </div>
            {effect.segment && (
                <TerrainSegmentEditor
                    segment={effect.segment}
                    path={`${path}.segment`}
                    onChange={(segment) =>
                        onChange(patchTerrain(effect, { segment }))
                    }
                />
            )}
        </>
    );
}
