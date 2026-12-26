'use client';

import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { usePreviewSlot } from '../panels/MapToolsSlot';

import { useHudSlotTargets } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import type { useBattleMapFog } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
import {
    type DmIds,
    isPlayed,
} from '@/lib/utils/battle/participant/control/control-ownership';
import type { BattleParticipant } from '@/types/battle';

const CHIP =
    'flex min-w-0 items-center gap-1 rounded-lg border border-hud-rule bg-black/70 px-2 py-1 text-hud-muted';

export function MapFogControls({
    fog,
    participants,
    isDM,
    dmUserIds = null,
    phone,
}: {
    fog: ReturnType<typeof useBattleMapFog>;
    participants: BattleParticipant[];
    isDM: boolean;
    dmUserIds?: DmIds;
    phone: boolean;
}) {
    const t = useTranslations('battle.map.fog');

    const slot = usePreviewSlot();

    const inGrid = !!useHudSlotTargets();

    const previewable = participants
        .filter(
            (participant) =>
                !participant.battleData.reserved &&
                isPlayed(participant, dmUserIds)
        )
        .map((participant) => ({
            value: participant.basicInfo.id,
            label: participant.basicInfo.name,
        }));

    const select = (triggerClassName: string) => (
        <SelectField
            aria-label={t('preview')}
            value={fog.preview.participantId}
            onValueChange={fog.preview.setParticipantId}
            options={previewable}
            allowNone
            noneLabel={t('dmView')}
            triggerClassName={triggerClassName}
        />
    );

    const preview = (
        <div className={CHIP}>
            {t('preview')}
            {select('h-7 max-w-40 text-xs')}
        </div>
    );

    return (
        <>
            {isDM &&
                slot &&
                createPortal(
                    <div className="flex flex-col gap-1.5 text-sm text-hud-muted">
                        {t('preview')}
                        {select('h-11 w-full text-sm')}
                    </div>,
                    slot
                )}
            <div
                hidden={inGrid}
                className={cn(
                    'z-20 flex max-w-full flex-wrap items-center gap-1.5 text-xs',
                    phone
                        ? 'shrink-0 px-1 pb-1'
                        : 'absolute top-[3.75rem] right-[calc(0.5rem+max(var(--hud-side-w,0px),var(--hud-dm-w,0px)))]'
                )}
            >
                {isDM && slot === undefined && preview}
                {fog.showRemember && (
                    <Label variant="plain" className={CHIP}>
                        <Checkbox
                            checked={fog.memory.remember}
                            onCheckedChange={(checked) =>
                                fog.memory.set(checked === true)
                            }
                        />
                        {t('remember')}
                    </Label>
                )}
                {fog.mode === 'vision' && (
                    <Label variant="plain" className={CHIP}>
                        <Checkbox
                            checked={fog.share.on}
                            onCheckedChange={(checked) =>
                                fog.share.set(checked === true)
                            }
                        />
                        {t('shareAllies')}
                    </Label>
                )}
            </div>
        </>
    );
}
