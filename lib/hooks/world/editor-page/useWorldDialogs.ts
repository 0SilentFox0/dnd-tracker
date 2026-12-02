'use client';

import { useState } from 'react';

export function useWorldDialogs() {
    const [creating, setCreating] = useState(false);

    const [detailsOpen, setDetailsOpen] = useState(false);

    const [treeOpen, setTreeOpen] = useState<boolean | null>(null);

    const [layersOpen, setLayersOpen] = useState(false);

    return {
        create: { open: creating, set: setCreating },
        details: { open: detailsOpen, set: setDetailsOpen },
        tree: { open: treeOpen, set: setTreeOpen },
        layersPanel: { open: layersOpen, set: setLayersOpen },
    };
}
