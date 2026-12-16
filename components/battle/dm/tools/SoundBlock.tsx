'use client';

import { AudioDock } from '@/components/audio/AudioDock';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { useBattleSceneData } from '@/lib/hooks/battle';

export function MusicBlock() {
    return (
        <div className="w-full [&>div]:w-full">
            <AudioDock placement="inline" />
        </div>
    );
}

export function SoundboardBlock() {
    const { battle } = useBattleSceneData();

    return (
        <div className="w-full [&>div]:w-full">
            <SoundboardPanel
                campaignId={battle.campaignId}
                collapsible={false}
            />
        </div>
    );
}
