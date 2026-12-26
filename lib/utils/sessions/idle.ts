import { SESSION_IDLE_MINUTES } from '@/lib/constants/campaign/sessions';

export const isSessionIdle = (lastActivityAt: Date, now: Date): boolean =>
    now.getTime() - lastActivityAt.getTime() >= SESSION_IDLE_MINUTES * 60_000;
