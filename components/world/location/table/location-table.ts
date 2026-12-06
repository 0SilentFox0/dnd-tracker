import { Table } from '@tiptap/extension-table';
import { ReactNodeViewRenderer } from '@tiptap/react';

import { LocationTableNodeView } from './LocationTableNodeView';

export const LocationTable = Table.extend({
    addNodeView() {
        return ReactNodeViewRenderer(LocationTableNodeView);
    },
}).configure({ resizable: false });
