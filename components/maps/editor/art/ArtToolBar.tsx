'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented, HudToggleChip } from '@/components/hud';
import { Label } from '@/components/ui/label';
import { BRUSH_TOOLS } from '@/lib/constants/map-art/lights';
import { isStampTool, type useMapArtEditor } from '@/lib/hooks/battle-maps';

type Art = ReturnType<typeof useMapArtEditor>;

type ArtToolValue = NonNullable<Art['tool']>;

const TOOL_GROUPS: {
    key: 'draw' | 'erase' | 'decor';
    tools: Exclude<ArtToolValue, 'stamp-select'>[];
}[] = [
    {
        key: 'draw',
        tools: ['floor', 'floor-fill', 'room', 'wall', 'opening', 'blocked'],
    },
    { key: 'erase', tools: ['floor-erase', 'wall-erase'] },
    { key: 'decor', tools: ['light', 'stamp'] },
];

const BRUSH_SIZES = ['1', '2', '3'].map((size) => ({
    value: size,
    label: size,
}));

export function ArtToolBar({ art }: { art: Art }) {
    const t = useTranslations('maps.editor.art');

    const ts = useTranslations('maps.editor.stamps');

    const { tool, brush } = art;

    const isActive = (value: ArtToolValue) =>
        value === 'stamp' ? isStampTool(tool) : tool === value;

    const toggle = (value: ArtToolValue) => {
        art.clearNotice();
        art.setTool(isActive(value) ? null : value);
    };

    return (
        <div className="space-y-3">
            {TOOL_GROUPS.map(({ key, tools }) => (
                <div
                    key={key}
                    role="group"
                    aria-label={t(`toolGroups.${key}`)}
                    className="space-y-1.5"
                >
                    <span className="hud-label">{t(`toolGroups.${key}`)}</span>
                    <div className="flex flex-wrap gap-1.5">
                        {tools.map((value) => (
                            <HudToggleChip
                                key={value}
                                active={isActive(value)}
                                title={t(`toolHint.${value}`)}
                                onClick={() => toggle(value)}
                            >
                                {value === 'stamp'
                                    ? ts('tool')
                                    : t(`tool.${value}`)}
                            </HudToggleChip>
                        ))}
                    </div>
                </div>
            ))}
            {tool && BRUSH_TOOLS.includes(tool) && (
                <div className="flex items-center gap-2">
                    <Label className="text-xs">{t('brushSize')}</Label>
                    <HudSegmented
                        id="art-brush-size"
                        label={t('brushSize')}
                        value={String(brush.size)}
                        options={BRUSH_SIZES}
                        onValueChange={(size) => brush.setSize(Number(size))}
                    />
                </div>
            )}
            {tool && (
                <p className="text-xs text-hud-muted" aria-live="polite">
                    {t(`toolHint.${tool}`)}
                </p>
            )}
        </div>
    );
}
