'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useConfirm } from '@/lib/hooks/common';
import type { useWorldEditor } from '@/lib/hooks/world/useWorldEditor';
import type { DeleteWorldLayerMode, WorldLayer } from '@/types/campaign/world';

/** An empty layer needs a plain confirmation; one with markers asks what to do with them. */
export function useRemoveLayer(
    layer: Pick<WorldLayer, 'id' | 'name'>,
    layers: ReturnType<typeof useWorldEditor>['layers'],
    markerCount: number
) {
    const confirm = useConfirm();

    const t = useTranslations('world.layers');

    const tc = useTranslations('common.actions');

    const [choosing, setChoosing] = useState(false);

    const remove = (mode?: DeleteWorldLayerMode) =>
        layers.remove.mutateOk({ id: layer.id, mode });

    const ask = async () => {
        if (markerCount > 0) {
            setChoosing(true);

            return;
        }

        const ok = await confirm({
            title: t('deleteTitle', { name: layer.name }),
            description: t('deleteEmptyDescription'),
            confirmLabel: tc('delete'),
            destructive: true,
        });

        if (ok) void remove();
    };

    const choose = (mode: DeleteWorldLayerMode | null) => {
        setChoosing(false);

        if (mode) void remove(mode);
    };

    return { ask, choosing, choose };
}
