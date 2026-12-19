'use client';

import { useTranslations } from 'next-intl';

import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/SwatchTile';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/lib/hooks/common';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { useSettlementStylePreviews } from '@/lib/hooks/terrain-location';
import { stripSettlement } from '@/lib/utils/terrain/settlement/edit/strip';
import { settlementLookOf } from '@/lib/utils/terrain/settlement/oblique';
import type { StampLook, TerrainStyle } from '@/types/terrain';

const STYLES: readonly TerrainStyle[] = ['color', 'ink'];

const LOOKS: readonly StampLook[] = ['painted', 'schematic'];

/** Whole-settlement style: palette (colour/parchment), look, and the destructive clear. */
export function SettlementStylePanel({ api }: { api: Pick<TerrainEditorApi, 'scene' | 'updateScene'> }) {
    const t = useTranslations('terrain.location');

    const confirm = useConfirm();

    const { previewOf } = useSettlementStylePreviews();

    const { scene } = api;

    const look = settlementLookOf(scene);

    const settlement = scene.settlement;

    const clear = async () => {
        if (!settlement) return;

        const ok = await confirm({
            title: t('clear.title'),
            description: t('clear.body'),
            confirmLabel: t('clear.confirm'),
            destructive: true,
        });

        if (ok) api.updateScene({ settlement: stripSettlement(settlement) });
    };

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
                <span className="hud-label">{t('style.palette.label')}</span>
                <SwatchGrid label={t('style.palette.label')} cols={2}>
                    {STYLES.map((style) => (
                        <SwatchTile
                            key={style}
                            variant="card"
                            label={t(`style.palette.${style}`)}
                            description={t(`style.palette.${style}Desc`)}
                            active={scene.style === style}
                            onSelect={() => api.updateScene({ style })}
                            src={previewOf(style, look)}
                            unoptimized
                            color="var(--hud-field)"
                        />
                    ))}
                </SwatchGrid>
            </div>
            <div className="flex flex-col gap-1.5">
                <span className="hud-label">{t('look.label')}</span>
                <SwatchGrid label={t('look.label')} cols={2}>
                    {LOOKS.map((value) => (
                        <SwatchTile
                            key={value}
                            variant="card"
                            label={t(`look.${value}`)}
                            description={value === 'painted' && scene.style === 'ink' ? t('style.look.needsColor') : t(`style.look.${value}Desc`)}
                            active={look === value}
                            disabled={value === 'painted' && scene.style === 'ink'}
                            onSelect={() => api.updateScene({ stampLook: value })}
                            src={previewOf(scene.style, value)}
                            unoptimized
                            color="var(--hud-field)"
                        />
                    ))}
                </SwatchGrid>
            </div>
            {settlement && (
                <Button variant="outline" className="border-hud-crimson text-hud-crimson-fg" onClick={() => void clear()}>
                    {t('clear.action')}
                </Button>
            )}
        </div>
    );
}
