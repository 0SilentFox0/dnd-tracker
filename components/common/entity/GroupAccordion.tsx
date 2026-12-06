'use client';

import type { ComponentProps, ReactNode } from 'react';

import { RenameGroupDialog } from '@/components/common/dialogs/RenameGroupDialog';

type RenameDialogProps = Pick<
    ComponentProps<typeof RenameGroupDialog>,
    'dialog' | 'rename'
>;

export function GroupAccordion({
    groupName,
    renameDialog,
    children,
}: {
    groupName: string;
    renameDialog: RenameDialogProps;
    children: ReactNode;
}) {
    return (
        <>
            {children}

            <RenameGroupDialog groupName={groupName} {...renameDialog} />
        </>
    );
}
