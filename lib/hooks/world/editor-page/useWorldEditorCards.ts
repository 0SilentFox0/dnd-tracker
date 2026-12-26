'use client';

import { useTranslations } from 'next-intl';

import type { WorldEditorData } from './useWorldEditorData';
import type { WorldEditorTools } from './useWorldEditorTools';
import type { useWorldSelection } from './useWorldSelection';

import { useConfirm } from '@/lib/hooks/common';
import { markerAnchor } from '@/lib/utils/world/geometry';
import type { UpdateEnemyData } from '@/types/campaign/world';

interface Options {
    data: WorldEditorData;
    tools: WorldEditorTools;
    selection: ReturnType<typeof useWorldSelection>;
    details: { open: boolean };
}

export function useWorldEditorCards({
    data,
    tools,
    selection,
    details,
}: Options) {
    const { markers, eyes, detail, enemyEditor } = data;

    const confirm = useConfirm();

    const t = useTranslations('world.removeMarker');

    const tc = useTranslations('common.actions');

    const selectedId = selection.marker.id;

    const enemyId = selection.enemy.id;

    const selectedMarker = selectedId
        ? markers.find((m) => m.id === selectedId)
        : undefined;

    const bubbleOpen =
        tools.drawing.tool === 'select' &&
        !eyes.asHeroId &&
        !!selectedMarker &&
        !details.open;

    const card = {
        marker: selectedMarker,
        open: bubbleOpen,
        point: selectedMarker ? markerAnchor(selectedMarker) : null,
    };

    const selectedEnemy = enemyId
        ? detail.data?.enemies?.find((e) => e.id === enemyId)
        : undefined;

    const enemy = {
        selected: selectedEnemy,
        card: selectedEnemy
            ? {
                  point: { x: selectedEnemy.x, y: selectedEnemy.y },
                  actions: {
                      onSave: (body: UpdateEnemyData) =>
                          void enemyEditor.update.mutateOk({
                              id: selectedEnemy.id,
                              data: body,
                          }),
                      onDelete: async () => {
                          const ok = await confirm({
                              title: t('title', { name: selectedEnemy.name }),
                              confirmLabel: tc('delete'),
                              destructive: true,
                          });

                          if (!ok) return;

                          void enemyEditor.remove.mutateOk(selectedEnemy.id);
                          selection.enemy.set(null);
                      },
                      onClose: () => selection.enemy.set(null),
                  },
              }
            : undefined,
    };

    return { card, enemy };
}
