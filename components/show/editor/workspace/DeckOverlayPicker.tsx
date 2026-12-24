import { OverlayPickerDialog } from '../overlay/OverlayPickerDialog';

import type { LayerEditing, useDeckEditor } from '@/lib/hooks/show';

export function DeckOverlayPicker({
    campaignId,
    upload,
    layerEdit: { actions, overlayPicker },
}: {
    campaignId: string;
    upload: ReturnType<typeof useDeckEditor>['upload'];
    layerEdit: LayerEditing;
}) {
    return (
        <OverlayPickerDialog
            campaignId={campaignId}
            open={overlayPicker.open}
            onOpenChange={overlayPicker.setOpen}
            onPick={{
                upload: async (file) => {
                    const up = await upload.uploadOverlay(file);

                    if (!up) return;

                    actions.addOverlay(
                        { kind: 'upload', url: up.url },
                        up.aspect
                    );
                    overlayPicker.setOpen(false);
                },
                content: (o) => {
                    actions.addOverlay(
                        {
                            kind: 'content',
                            url: o.imageUrl,
                            ref: { type: o.type, id: o.id },
                        },
                        null
                    );
                    overlayPicker.setOpen(false);
                },
            }}
        />
    );
}
