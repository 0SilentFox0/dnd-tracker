'use client';

import { useTranslations } from 'next-intl';
import { useMediaDeviceSelect } from '@livekit/components-react';
import { Settings2 } from 'lucide-react';

import { CallModePicker } from '../CallModePicker';

import { HudIconButton } from '@/components/hud';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { SelectField } from '@/components/ui/select-field';
import type { CallDockVariant } from '@/types/media/call';

type DeviceKind = 'audioinput' | 'videoinput' | 'audiooutput';

function DeviceSelect({ kind, label }: { kind: DeviceKind; label: string }) {
    const { devices, activeDeviceId, setActiveMediaDevice } =
        useMediaDeviceSelect({ kind });

    // a refused permission leaves devices with an empty id, which Select refuses
    const known = devices.filter((d) => d.deviceId);

    return (
        <SelectField
            aria-label={label}
            value={activeDeviceId}
            onValueChange={(id) =>
                setActiveMediaDevice(id).catch(() => undefined)
            }
            options={known.map((d, i) => ({
                value: d.deviceId,
                label: d.label || `${label} ${i + 1}`,
            }))}
            disabled={known.length === 0}
        />
    );
}

export function CallMenu({ variant }: { variant: CallDockVariant }) {
    const t = useTranslations('call');

    return (
        <Popover>
            <PopoverTrigger asChild>
                <HudIconButton size="sm" aria-label={t('devices.title')}>
                    <Settings2 className="size-4" aria-hidden />
                </HudIconButton>
            </PopoverTrigger>
            <PopoverContent className="hud-surface flex w-72 flex-col gap-3">
                <CallModePicker variant={variant} />
                <DeviceSelect kind="audioinput" label={t('devices.mic')} />
                <DeviceSelect kind="videoinput" label={t('devices.camera')} />
                <DeviceSelect kind="audiooutput" label={t('devices.speaker')} />
            </PopoverContent>
        </Popover>
    );
}
