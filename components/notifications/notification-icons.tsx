import {
    Gem,
    MessageCircleQuestion,
    MessageSquareReply,
    Sparkles,
    TrendingUp,
    UserRound,
} from 'lucide-react';

import type { NotificationType } from '@/lib/constants/platform/notifications';

export const NOTIFICATION_ICONS = {
    level: <TrendingUp className="size-5" />,
    item: <Gem className="size-5" />,
    spell: <Sparkles className="size-5" />,
    acquaintance: <UserRound className="size-5" />,
    dmRequest: <MessageCircleQuestion className="size-5" />,
    dmAnswer: <MessageSquareReply className="size-5" />,
} satisfies Record<NotificationType, React.ReactNode>;
