import { isUngroupedKey } from '@/lib/constants/ungrouped';

export interface GroupRenameActions {
    handlers: {
        openRenameDialog: () => void;
        confirmRemoveAll: () => Promise<unknown> | unknown;
        handleRenameGroup: () => void;
        closeRenameDialog: () => void;
    };
    dialogs: { rename: { open: boolean; setOpen: (open: boolean) => void } };
    state: { newGroupName: string; setNewGroupName: (v: string) => void };
    pending: { isRenaming: boolean };
}

export function groupRenameParts(
    actions: GroupRenameActions,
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
