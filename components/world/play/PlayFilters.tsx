'use client';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { LayerLegend } from '@/components/world/nav/LayerLegend';
import { TrailLegend } from '@/components/world/nav/TrailLegend';
import { WorldFilterLegend } from '@/components/world/nav/WorldFilterLegend';
import type { WorldPlayView } from '@/lib/hooks/world';

export function PlayFilters({
    play,
    trail,
}: Pick<WorldPlayView, 'play' | 'trail'>) {
    if (!play.layers.items.length && !trail.trails.length) return null;

    return (
        <InHudHost id="filters">
            <WorldFilterLegend>
                <LayerLegend
                    layers={play.layers.items}
                    hidden={play.layers.hidden}
                    onToggle={play.layers.toggle}
                    showUnlayered={play.layers.showUnlayered}
                />
                <TrailLegend
                    trails={trail.trails}
                    sessions={trail.sessions}
                    visible={trail.visible}
                    onToggle={trail.toggle}
                />
            </WorldFilterLegend>
        </InHudHost>
    );
}
