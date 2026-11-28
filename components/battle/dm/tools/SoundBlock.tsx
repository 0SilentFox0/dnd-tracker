'use client';

import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { useBattleScene } from '@/lib/hooks/battle';

export function SoundBlock() {
    const { battle } = useBattleScene();

    return (
        <div className="flex w-full flex-col gap-2 [&>div]:w-full">
            <SoundboardPanel campaignId={battle.campaignId} />
        </div>
    );
}
