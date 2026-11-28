'use client';

import { createBoolStore } from './bool-store';

const store = createBoolStore();

export const holdFxQueue = store.set;

export const useFxHeld = store.use;
