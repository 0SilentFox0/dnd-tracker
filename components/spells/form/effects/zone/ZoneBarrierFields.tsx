'use client';

import { useTranslations } from 'next-intl';

import type { ZoneExtrasEditorProps } from '../ZoneExtrasEditor';
import { ZoneToggle } from './ZoneToggle';

import { CommaListInput } from '@/components/ui/comma-list-input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    barrierTags,
    barrierWhoKind,
    DEFAULT_BARRIER,
    setBarrierWho,
    setZoneBarrier,
    ZONE_BARRIER_BLOCKS,
    ZONE_BARRIER_WHO,
    type ZoneBarrier,
} from '@/lib/utils/spells/editor/zone-fields';

export function ZoneBarrierFields({
    zone,
    onChange,
    path,
}: ZoneExtrasEditorProps) {
    const z = useTranslations('editors.spellEffects.zone');

    const { barrier } = zone;

    const setBarrier = (next?: ZoneBarrier) =>
        onChange(setZoneBarrier(zone, next));

    return (
        <>
            <ZoneToggle
                id={`${path}.barrier`}
                checked={!!barrier}
                label={z('barrier')}
                onChange={(on) => setBarrier(on ? DEFAULT_BARRIER : undefined)}
            />
            {barrier && (
                <div className="grid grid-cols-2 gap-2 [&>*]:min-w-0">
                    <div>
                        <Label htmlFor={`${path}.barrier.blocks`}>
                            {z('barrierBlocks')}
                        </Label>
                        <SelectField
                            id={`${path}.barrier.blocks`}
                            value={barrier.blocks}
                            options={ZONE_BARRIER_BLOCKS.map((b) => ({
                                value: b,
                                label: z(`barrierBlocksOptions.${b}`),
                            }))}
                            onValueChange={(blocks) =>
                                setBarrier({
                                    ...barrier,
                                    blocks: blocks as typeof barrier.blocks,
                                })
                            }
                        />
                    </div>
                    <div>
                        <Label htmlFor={`${path}.barrier.who`}>
                            {z('barrierWho')}
                        </Label>
                        <SelectField
                            id={`${path}.barrier.who`}
                            value={barrierWhoKind(barrier)}
                            options={ZONE_BARRIER_WHO.map((w) => ({
                                value: w,
                                label: z(`barrierWhoOptions.${w}`),
                            }))}
                            onValueChange={(who) =>
                                setBarrier(
                                    setBarrierWho(
                                        barrier,
                                        who as (typeof ZONE_BARRIER_WHO)[number]
                                    )
                                )
                            }
                        />
                    </div>
                    {typeof barrier.who !== 'string' && (
                        <div className="col-span-2">
                            <Label htmlFor={`${path}.barrier.tags`}>
                                {z('barrierTags')}
                            </Label>
                            <CommaListInput
                                id={`${path}.barrier.tags`}
                                value={barrierTags(barrier)}
                                onChange={(tags) =>
                                    // an emptied field keeps the last tags until something is typed
                                    tags.length > 0 &&
                                    setBarrier(
                                        setBarrierWho(barrier, 'tags', tags)
                                    )
                                }
                            />
                        </div>
                    )}
                </div>
            )}
        </>
    );
}
