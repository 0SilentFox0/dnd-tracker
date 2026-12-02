'use client';

import { createBoolStore } from '@/lib/hooks/battle/scene/bool-store';

const store = createBoolStore();

export const holdFxQueue = store.set;

export const useFxHeld = store.use;
