'use client';

import { AudioDock } from '@/components/audio/AudioDock';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { useBattleSceneData } from '@/lib/hooks/battle';

export function SoundBlock() {
    const { battle } = useBattleSceneData();

    return (
        <div className="flex w-full flex-col gap-2 [&>div]:w-full">
            <AudioDock placement="inline" />
            <SoundboardPanel
                campaignId={battle.campaignId}
                collapsible={false}
            />
        </div>
    );
}
