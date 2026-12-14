'use client';

import { GridOpacityRow } from './GridOpacityRow';
import { MapBackgroundImage } from './MapBackgroundImage';
import { MapBiomeField } from './MapBiomeField';
import { MapGridAlignment } from './MapGridAlignment';

import type { BattleMapEditor } from '@/lib/hooks/battles';

export function MapBackgroundSection({ editor }: { editor: BattleMapEditor }) {
    return (
        <div className="space-y-4">
            <MapBiomeField
                value={editor.state.map.biome}
                onChange={editor.actions.setBiome}
            />
            <MapGridAlignment editor={editor} />
            <GridOpacityRow editor={editor} />
            <MapBackgroundImage editor={editor} />
        </div>
    );
}
