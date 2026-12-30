'use client';

import { HudButton } from '@/components/hud';
import { useBattleSceneChrome } from '@/lib/hooks/battle';

export function BattleToast() {
    const { toast } = useBattleSceneChrome();

    if (!toast.message) return null;

    return (
        <HudButton
            type="button"
            onClick={toast.dismiss}
            role="status"
            data-battle-toast
            className="flex min-h-10 w-full animate-[hud-fade_.2s] items-center gap-2.5 border border-hud-line bg-hud-surface/95 px-3.5 text-left text-sm text-hud-text"
        >
            {toast.message}
        </HudButton>
    );
}
