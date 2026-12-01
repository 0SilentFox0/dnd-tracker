// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { GroupAccordion } from '@/components/common/entity/GroupAccordion';

vi.mock('@/components/common/dialogs/RenameGroupDialog', () => ({
    RenameGroupDialog: ({ groupName }: { groupName: string }) => (
        <div data-testid="rename">{groupName}</div>
    ),
}));

afterEach(cleanup);

const renameDialog = {
    dialog: { open: false, onOpenChange: vi.fn() },
    rename: {
        value: '',
        onChange: vi.fn(),
        onConfirm: vi.fn(),
        onCancel: vi.fn(),
        isPending: false,
    },
};

it('renders children and the rename dialog when editable', () => {
    render(
        <GroupAccordion groupName="G" canEdit renameDialog={renameDialog}>
            <span>body</span>
        </GroupAccordion>
    );

    expect(screen.getByText('body')).toBeTruthy();
    expect(screen.getByTestId('rename').textContent).toBe('G');
});

it('omits the rename dialog when read-only', () => {
    render(
        <GroupAccordion groupName="G" canEdit={false} renameDialog={renameDialog}>
            <span>body</span>
        </GroupAccordion>
    );

    expect(screen.queryByTestId('rename')).toBeNull();
});
