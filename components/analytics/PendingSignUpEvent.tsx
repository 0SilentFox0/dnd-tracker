'use client';

import { useEffect } from 'react';

import { flushPendingSignUp } from '@/lib/analytics/events';

export function PendingSignUpEvent() {
    useEffect(flushPendingSignUp, []);

    return null;
}
