import { expect, it, vi } from 'vitest';

import { groupRenameParts } from '@/components/common/entity/group-rename';
import { UNGROUPED_KEY } from '@/lib/constants/ungrouped';

const actions = {
    handlers: {
        openRenameDialog: vi.fn(),
        confirmRemoveAll: vi.fn().mockResolvedValue(undefined),
        handleRenameGroup: vi.fn(),
        closeRenameDialog: vi.fn(),
    },
    dialogs: { rename: { open: true, setOpen: vi.fn() } },
    state: { newGroupName: 'x', setNewGroupName: vi.fn() },
    pending: { isRenaming: false },
} as unknown as Parameters<typeof groupRenameParts>[0];

it('builds the menu only for an editable real group', () => {
    const real = groupRenameParts(actions, {
        groupId: 'g',
        groupKey: 'A',
        canEdit: true,
    });

    expect(real.menu?.onRename).toBe(actions.handlers.openRenameDialog);

    for (const args of [
        { groupId: 'g', groupKey: UNGROUPED_KEY, canEdit: true },
        { groupId: undefined, groupKey: 'A', canEdit: true },
        { groupId: 'g', groupKey: 'A', canEdit: false },
    ])
        expect(groupRenameParts(actions, args).menu).toBeUndefined();
});

it('maps dialog and rename state', () => {
    const { renameDialog } = groupRenameParts(actions, {
        groupKey: 'A',
        canEdit: true,
    });

    expect(renameDialog.dialog.open).toBe(true);
    expect(renameDialog.rename.value).toBe('x');
    expect(renameDialog.rename.isPending).toBe(false);
});
