import { useState } from 'react';

import { useUnsavedChangesGuard } from '@/lib/hooks/common';

/**
 * Asks before a started quiz is left. `started` counts only what a person can do:
 * a default race or class is filled in by itself.
 */
export function useQuizLeaveGuard(started: boolean, created: boolean) {
    const [touched, setTouched] = useState(false);

    if (started && !touched) setTouched(true);

    useUnsavedChangesGuard(touched && !created);
}
