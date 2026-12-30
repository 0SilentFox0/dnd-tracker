import type { ComponentType, ReactNode } from 'react';

export type RailIcon = ComponentType<{ className?: string }>;

export interface RailViewLeaf {
    key: string;
    href: string;
    icon: RailIcon;
    label: string;
    unread?: boolean;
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
    expand: string;
    collapse: string;
    skip: string;
    settings: string;
    help: string;
    unread: string;
}

export interface RailProps {
    groups: RailViewGroup[];
    activeKey: string | null;
    labels: RailLabels;
    help: { href: string; icon: RailIcon; label: string; active: boolean };
}

export interface SideRailProps extends RailProps {
    home: { href: string; icon: RailIcon };
    settings: { href: string; icon: RailIcon; label: string; active?: boolean };
    brand: { href: string; label: string; mark: ReactNode };
    expansion: { expanded: boolean; onToggle: () => void };
}

export const railAriaLabel = (leaf: RailViewLeaf, unread: string) =>
    leaf.unread ? `${leaf.label} · ${unread}` : leaf.label;

export const isViewFlyout = (e: RailViewEntry): e is RailViewFlyout =>
    'items' in e;
