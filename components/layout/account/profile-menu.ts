import {
    CircleHelp,
    Crown,
    Dices,
    Globe,
    KeyRound,
    LogOut,
    type LucideIcon,
    MessageSquareText,
    Sparkles,
    UserRoundCog,
    Volume2,
} from 'lucide-react';

type ProfileMenuId =
    | 'help'
    | 'feedback'
    | 'password'
    | 'preferences'
    | 'dice'
    | 'soundLibrary'
    | 'aiKeys'
    | 'subscription'
    | 'switchAccount'
    | 'signOut';

export type ProfileMenuEntry = {
    id: ProfileMenuId;
    icon: LucideIcon;
    labelKey: ProfileMenuId;
} & ({ href: string } | { action: 'switchAccount' | 'signOut' });

export const PROFILE_MENU: readonly ProfileMenuEntry[] = [
    {
        id: 'preferences',
        icon: Globe,
        labelKey: 'preferences',
        href: '/settings/preferences',
    },
    { id: 'dice', icon: Dices, labelKey: 'dice', href: '/settings/dice' },
    {
        id: 'password',
        icon: KeyRound,
        labelKey: 'password',
        href: '/settings/password',
    },
    { id: 'aiKeys', icon: Sparkles, labelKey: 'aiKeys', href: '/settings/ai' },
    {
        id: 'subscription',
        icon: Crown,
        labelKey: 'subscription',
        href: '/settings/subscription',
    },
    {
        id: 'soundLibrary',
        icon: Volume2,
        labelKey: 'soundLibrary',
        href: '/library/sounds',
    },
    { id: 'help', icon: CircleHelp, labelKey: 'help', href: '/help' },
    {
        id: 'feedback',
        icon: MessageSquareText,
        labelKey: 'feedback',
        href: '/feedback',
    },
    {
        id: 'switchAccount',
        icon: UserRoundCog,
        labelKey: 'switchAccount',
        action: 'switchAccount',
    },
    { id: 'signOut', icon: LogOut, labelKey: 'signOut', action: 'signOut' },
];
