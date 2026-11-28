'use client';

import { AudioDock } from '@/components/audio/AudioDock';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { useBattleScene } from '@/lib/hooks/battle';

// phone keeps the player strip on the stage: the sheet unmounts on close and would stop the video
export function SoundBlock({ phone }: { phone: boolean }) {
    const { battle } = useBattleScene();

    return (
        <div className="flex w-full flex-col gap-2 [&_[data-battle-audio]_section]:w-full [&>div]:w-full">
            {!phone && <AudioDock placement="corner" />}
            <SoundboardPanel campaignId={battle.campaignId} />
        </div>
    );
}
