import { useState } from 'react';

export type ClassFormTabId =
    | 'map'
    | 'basics'
    | 'table'
    | 'features'
    | 'subclasses';

export function useClassFormTab() {
    const [tab, setTab] = useState<ClassFormTabId>('basics');

    const openLevel = (_: number, column: string) =>
        setTab(column === 'subclass' ? 'subclasses' : 'features');

    return { tab, setTab, openLevel };
}
