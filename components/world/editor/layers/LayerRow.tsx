'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Crosshair, Trash2 } from 'lucide-react';

import { LayerDeleteDialog } from './LayerDeleteDialog';
import { LayerAccessTab, LayerAppearanceTab, LayerImageTab } from './LayerTabs';

import { HudButton, HudIconButton } from '@/components/hud';
import { HudTabs } from '@/components/hud/form';
import { Input } from '@/components/ui/input';
import { WORLD_NAME_MAX } from '@/lib/constants/campaign/world';
import {
    useLayerForm,
    useRemoveLayer,
    type useWorldEditor,
} from '@/lib/hooks/world';
import type { WorldLayer } from '@/types/campaign/world';
import type { RosterHero } from '@/types/characters/roster';

interface LayerRowProps {
    campaignId: string;
    layer: WorldLayer;
    ops: ReturnType<typeof useWorldEditor>['layers'];
    heroes: Pick<RosterHero, 'id' | 'name'>[];
    markerCount: number;
    mapAspect: number;
    state: {
        active: boolean;
        onActivate(): void;
        editingImage: boolean;
        onToggleImageEdit(): void;
    };
}

export function LayerRow({
    campaignId,
    layer,
    ops,
    heroes,
    markerCount,
    mapAspect,
    state,
}: LayerRowProps) {
    const t = useTranslations('world.layers');

    const [section, setSection] = useState<'appearance' | 'access' | 'image'>(
        'appearance'
    );

    const form = useLayerForm({ campaignId, layer, layers: ops, mapAspect });

    const removal = useRemoveLayer(layer, ops, markerCount);

    return (
        <li
            data-testid={`layer-row-${layer.id}`}
            data-active={state.active}
            className="world-layer-settings min-w-0 space-y-3"
        >
            <div className="flex items-center gap-2">
                <Input
                    aria-label={t('name')}
                    maxLength={WORLD_NAME_MAX}
                    value={form.name}
                    onChange={(e) => form.setName(e.target.value)}
                    onBlur={form.commitName}
                    onKeyDown={(e) =>
                        e.key === 'Enter' && e.currentTarget.blur()
                    }
                />
                <HudIconButton
                    size="md"
                    aria-label={t('delete')}
                    title={t('delete')}
                    onClick={() => void removal.ask()}
                >
                    <Trash2 className="size-4" aria-hidden />
                </HudIconButton>
            </div>
            <HudButton
                type="button"
                aria-pressed={state.active}
                onClick={state.onActivate}
                className="flex min-h-10 w-fit max-w-full items-center gap-2 text-base text-hud-accent-fg"
            >
                <Crosshair className="size-4 shrink-0" aria-hidden />
                {state.active ? t('deactivate') : t('activate')}
            </HudButton>
            <HudTabs
                value={section}
                onValueChange={setSection}
                styles={{ content: 'world-layer-tab' }}
                tabs={[
                    {
                        id: 'appearance',
                        label: t('sections.appearance'),
                        content: <LayerAppearanceTab layer={layer} form={form} />,
                    },
                    {
                        id: 'access',
                        label: t('sections.access'),
                        content: (
                            <LayerAccessTab
                                layer={layer}
                                form={form}
                                heroes={heroes}
                            />
                        ),
                    },
                    {
                        id: 'image',
                        label: t('sections.image'),
                        content: (
                            <LayerImageTab
                                layer={layer}
                                form={form}
                                placing={{
                                    on: state.editingImage,
                                    toggle: state.onToggleImageEdit,
                                }}
                            />
                        ),
                    },
                ]}
            />
            <LayerDeleteDialog
                open={removal.choosing}
                name={layer.name}
                markerCount={markerCount}
                onChoose={removal.choose}
            />
        </li>
    );
}
