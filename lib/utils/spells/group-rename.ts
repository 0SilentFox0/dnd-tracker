import { isUngroupedKey } from '@/lib/constants/ungrouped';
import type { useSpellGroupActions } from '@/lib/hooks/spells';

export function groupRenameParts(
    actions: ReturnType<typeof useSpellGroupActions>,
    {
        groupId,
        groupKey,
        canEdit,
    }: { groupId?: string; groupKey: string; canEdit: boolean }
) {
    const menu =
        canEdit && !isUngroupedKey(groupKey) && groupId
            ? {
                  onRename: actions.handlers.openRenameDialog,
                  onRemoveAll: () => void actions.handlers.confirmRemoveAll(),
              }
            : undefined;

    const renameDialog = {
        dialog: {
            open: actions.dialogs.rename.open,
            onOpenChange: actions.dialogs.rename.setOpen,
        },
        rename: {
            value: actions.state.newGroupName,
            onChange: actions.state.setNewGroupName,
            onConfirm: actions.handlers.handleRenameGroup,
            onCancel: actions.handlers.closeRenameDialog,
            isPending: actions.pending.isRenaming,
        },
    };

    return { menu, renameDialog };
}
