'use client';

import type { ComponentProps, ReactNode } from 'react';

import { RenameGroupDialog } from '@/components/common/dialogs/RenameGroupDialog';

type RenameDialogProps = Pick<
    ComponentProps<typeof RenameGroupDialog>,
    'dialog' | 'rename'
>;

export function GroupAccordion({
    groupName,
    canEdit,
    renameDialog,
    children,
}: {
    groupName: string;
    canEdit: boolean;
    renameDialog: RenameDialogProps;
    children: ReactNode;
}) {
    return (
        <>
            {children}

            {canEdit && (
                <RenameGroupDialog groupName={groupName} {...renameDialog} />
            )}
        </>
    );
}
