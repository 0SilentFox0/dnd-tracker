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
import { cn } from '@/lib/utils';
import {
    LIVE_LAYER_GROUPS,
    liveLayerGroup,
} from '@/lib/utils/show/layers/live';

function LayerPanelRow({
    row: { layer, on, n, hotkey },
    panel: { toggle, strike },
}: {
    row: LayerPanelModel['rows'][number];
    panel: LayerPanelModel;
}) {
    const t = useTranslations('show.live');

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

    const verb = reveal ? (on ? 'open' : 'close') : on ? 'hide' : 'show';

    return (
        <li className="flex h-9 items-center gap-2 rounded-sm px-1.5 [--hud-cell:32px] hover:bg-[color-mix(in_srgb,var(--hud-accent)_16%,transparent)]">
            <span
                aria-hidden
                className="w-4 shrink-0 text-center text-xs text-hud-muted tabular-nums"
            >
                {hotkey}
            </span>
            <Icon aria-hidden className="size-5 shrink-0 text-hud-text" />
            <span
                className={cn(
                    'min-w-0 flex-1 truncate text-sm',
                    on ? 'text-hud-ink' : 'text-hud-muted'
                )}
            >
                {name}
            </span>
            {layer.type === 'effect' && layer.kind === 'lightning' && (
                <HudToolTile
                    variant="compact"
                    icon={StrikeIcon}
                    label={{ name: t('strike.name'), hint: t('strike.hint') }}
                    onClick={() => strike(layer.id)}
                />
            )}
            <HudToolTile
                variant="compact"
                icon={toggleIcon}
                label={{ name: t(verb), hint: name, hotkey }}
                state={{ active: on }}
                onClick={() => toggle(layer.id, !on)}
            />
        </li>
    );
}

export function ShowLayerPanel({ panel }: { panel: LayerPanelModel }) {
    const t = useTranslations('show.live');

    const { rows } = panel;

    const groups = LIVE_LAYER_GROUPS.map(
        (g) => [g, rows.filter((r) => liveLayerGroup(r.layer) === g)] as const
    ).filter(([, groupRows]) => groupRows.length > 0);

    return (
        <section aria-label={t('title')} className="min-w-0 space-y-1">
            <span className="hud-label">{t('title')}</span>
            {rows.length === 0 && (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            )}
            {groups.map(([group, groupRows]) => (
                <div key={group} className="space-y-0.5">
                    <h4 className="hud-label pt-1">
                        {t(`groups.${group}`)}
                    </h4>
                    <ul className="space-y-0.5">
                        {groupRows.map((row) => (
                            <LayerPanelRow
                                key={row.layer.id}
                                row={row}
                                panel={panel}
                            />
                        ))}
                    </ul>
                </div>
            ))}
        </section>
    );
}
