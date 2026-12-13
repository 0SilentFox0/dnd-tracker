'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { BattleMap } from '@/components/battle/map';
import { GeneratorPanel } from '@/components/battle/map/panels/generator/GeneratorPanel';
import { MapWorkbench } from '@/components/maps/editor/MapWorkbench';
import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';
import { useGeneratorSetup } from '@/lib/hooks/battle-maps';

const NO_PARTICIPANTS: never[] = [];

const LEFT_RAIL = { sidebarSide: 'left' } as const;

const PREVIEW_MAP = {
    background: null,
    plainGrid: true,
    opacity: DEFAULT_BATTLE_MAP.opacity,
} as const;

export function GeneratorWorkbench({
    campaignId,
    onSaved,
    onCancel,
}: {
    campaignId: string;
    onSaved: (mapId: string) => void;
    onCancel: () => void;
}) {
    const t = useTranslations('battleSetup.map');

    const tg = useTranslations('maps.generator');

    const [fullscreen, setFullscreen] = useState(false);

    const { generator, accept } = useGeneratorSetup(campaignId, onSaved);

    const { scene, revision } = generator.draft;

    const { dims } = generator.size;

    return (
        <MapWorkbench
            fullscreen={{ value: fullscreen, set: setFullscreen, label: t('fullscreen') }}
            layout={LEFT_RAIL}
            canvas={
                <BattleMap
                    map={{ ...dims, ...PREVIEW_MAP }}
                    participants={NO_PARTICIPANTS}
                    look={{ className: 'h-full' }}
                    editing={{
                        showDefaultBackground: false,
                        dmView: true,
                        art: scene
                            ? { mapId: 'generator-preview', scene, revision }
                            : null,
                    }}
                />
            }
            sidebar={
                <GeneratorPanel
                    generator={generator}
                    accept={{
                        label: tg('accept'),
                        pending: accept.isPending,
                        onAccept: () => void accept.run(),
                    }}
                    onCancel={onCancel}
                />
            }
        />
    );
}
