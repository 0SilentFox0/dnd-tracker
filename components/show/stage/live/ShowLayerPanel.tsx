'use client';

import { useTranslations } from 'next-intl';

import {
    LayerHiddenIcon,
    LayerShownIcon,
    RevealCoveredIcon,
    RevealOpenIcon,
    StrikeIcon,
} from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { layerIcon } from '@/components/show/layer-icon';
import type { LayerPanelModel } from '@/lib/hooks/show';

export function ShowLayerPanel({ panel }: { panel: LayerPanelModel }) {
    const t = useTranslations('show.live');

    const { rows, toggle, strike } = panel;

    return (
        <section aria-label={t('title')} className="min-w-0 space-y-1">
            <span className="hud-label">{t('title')}</span>
            {rows.length === 0 && (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            )}
            <ul className="space-y-0.5">
                {rows.map(({ layer, on, n, hotkey }) => {
                    const Icon = layerIcon(layer);

                    const reveal = layer.type === 'reveal';

                    const name =
                        layer.name ??
                        (layer.type === 'effect'
                            ? t(`effects.${layer.kind}`)
                            : t(`names.${layer.type}`, { n }));

                    const toggleIcon = reveal
                        ? on
                            ? RevealCoveredIcon
                            : RevealOpenIcon
                        : on
                          ? LayerShownIcon
                          : LayerHiddenIcon;

                    const verb = reveal
                        ? on
                            ? 'open'
                            : 'close'
                        : on
                          ? 'hide'
                          : 'show';

                    return (
                        <li
                            key={layer.id}
                            className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-hud-ink"
                        >
                            <Icon aria-hidden className="size-5 shrink-0" />
                            <span className="min-w-0 flex-1 truncate text-sm">
                                {name}
                            </span>
                            {layer.type === 'effect' &&
                                layer.kind === 'lightning' && (
                                    <HudToolTile
                                        compact
                                        icon={StrikeIcon}
                                        label={{
                                            name: t('strike.name'),
                                            hint: t('strike.hint'),
                                        }}
                                        onClick={() => strike(layer.id)}
                                    />
                                )}
                            <HudToolTile
                                compact
                                icon={toggleIcon}
                                label={{
                                    name: t(verb),
                                    hint: name,
                                    hotkey,
                                }}
                                state={{ active: on }}
                                onClick={() => toggle(layer.id, !on)}
                            />
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
