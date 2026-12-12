import type { ComponentType } from 'react';

type RailIcon = ComponentType<{ className?: string }>;

export interface RailViewLeaf {
    key: string;
    href: string;
    icon: RailIcon;
    label: string;
}

export interface RailViewFlyout {
    key: string;
    icon: RailIcon;
    label: string;
    items: RailViewLeaf[];
}

export type RailViewEntry = RailViewLeaf | RailViewFlyout;

export interface RailViewGroup {
    id: string;
    entries: RailViewEntry[];
}

export interface RailLabels {
    nav: string;
    more: string;
    home: string;
}

export interface RailProps {
    groups: RailViewGroup[];
    activeKey: string | null;
    labels: RailLabels;
}

export const isViewFlyout = (e: RailViewEntry): e is RailViewFlyout =>
    'items' in e;
