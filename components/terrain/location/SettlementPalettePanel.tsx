'use client';

import { useTranslations } from 'next-intl';

import { PLACE_TOOL_ID } from './settlementTools';

import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/SwatchTile';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { type SettlementTools, useSettlementSwatches } from '@/lib/hooks/terrain-location';
import { useTranslator } from '@/lib/i18n/use-translator';
import { PALETTE } from '@/lib/utils/terrain/settlement/edit/palette';
import { renderLookOf } from '@/lib/utils/terrain/settlement/oblique';

interface Props {
    api: TerrainEditorApi;
    tools: Pick<SettlementTools, 'state' | 'set'>;
}

export function SettlementPalettePanel({ api, tools }: Props) {
    const t = useTranslations('terrain.location.palette');

    const tDynamic = useTranslator('terrain');

    const swatches = useSettlementSwatches(api.scene.style, renderLookOf(api.scene));

    const placing = api.tool === PLACE_TOOL_ID;

    return (
        <div className="flex flex-col gap-3">
            {PALETTE.map(({ group, items }) => (
                <div key={group} className="flex flex-col gap-1.5">
                    <h3 className="hud-label">{t(`groups.${group}`)}</h3>
                    <SwatchGrid label={t(`groups.${group}`)}>
                        {items.map((id) => (
                            <SwatchTile
                                key={id}
                                label={tDynamic(`location.palette.items.${id}`)}
                                active={placing && tools.state.brush === id}
                                onSelect={() => {
                                    tools.set({ brush: id });
                                    api.setTool(PLACE_TOOL_ID);
                                }}
                                src={swatches.get(id)}
                                unoptimized
                                color="var(--hud-field)"
                            />
                        ))}
                    </SwatchGrid>
                </div>
            ))}
        </div>
    );
}
