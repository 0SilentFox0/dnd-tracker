import { Table } from '@tiptap/extension-table';
import { ReactNodeViewRenderer } from '@tiptap/react';

import { PageTableNodeView } from './PageTableNodeView';

export const PageTable = Table.extend({
    addNodeView() {
        return ReactNodeViewRenderer(PageTableNodeView);
    },
}).configure({ resizable: false });
