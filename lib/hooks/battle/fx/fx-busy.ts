'use client';

import { createBoolStore } from '@/lib/hooks/battle/scene/bool-store';

const store = createBoolStore();

export const setFxBusy = store.set;

export const useFxBusy = store.use;
