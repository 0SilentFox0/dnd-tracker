'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { PLACE_TOOL_ID } from './settlementTools';

import { GroupedPalette } from '@/components/common/GroupedPalette';
import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/SwatchTile';
import { type TerrainEditorApi, usePaletteGroups } from '@/lib/hooks/terrain';
import { type SettlementTools, useSettlementSwatches } from '@/lib/hooks/terrain-location';
import { useTranslator } from '@/lib/i18n/use-translator';
import { PALETTE, type PaletteGroup, type PaletteId } from '@/lib/utils/terrain/settlement/edit/palette';
import { renderLookOf } from '@/lib/utils/terrain/settlement/oblique';

interface Props {
    api: TerrainEditorApi;
    tools: Pick<SettlementTools, 'state' | 'set'>;
}

const GROUPS = PALETTE.map(({ group, items }) => ({ id: group, items }));

const groupOf = (brush: PaletteId) => PALETTE.find((g) => g.items.includes(brush))?.group;

export function SettlementPalettePanel({ api, tools }: Props) {
    const t = useTranslations('terrain.location.palette');

    const tDynamic = useTranslator('terrain');

    const swatches = useSettlementSwatches(api.scene.style, renderLookOf(api.scene));

    const { sections, reveal } = usePaletteGroups<PaletteId, PaletteGroup>({
        mode: 'settlement-build',
        groups: GROUPS,
        selectedGroup: groupOf(tools.state.brush),
    });

    if (api.tool !== PLACE_TOOL_ID) return null;

    return (
        <GroupedPalette
            sections={sections}
            labelOf={(group) => t(`groups.${group}`)}
            renderPreview={(items) => (
                <span className="ml-auto flex gap-0.5" aria-hidden>
                    {items.slice(0, 4).map((id) => {
                        const src = swatches.get(id);

                        return src ? (
                            <Image key={id} src={src} alt="" width={20} height={20} unoptimized className="size-5 rounded-sm border border-hud-line object-cover" />
                        ) : null;
                    })}
                </span>
            )}
            renderItems={(items) => (
                <SwatchGrid label={t('label')}>
                    {items.map((id) => (
                        <SwatchTile
                            key={id}
                            label={tDynamic(`location.palette.items.${id}`)}
                            active={tools.state.brush === id}
                            onSelect={() => {
                                tools.set({ brush: id });

                                const group = groupOf(id);

                                if (group) reveal(group);
                            }}
                            src={swatches.get(id)}
                            unoptimized
                            color="var(--hud-field)"
                        />
                    ))}
                </SwatchGrid>
            )}
        />
    );
}
