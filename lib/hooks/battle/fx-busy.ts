'use client';

import { createBoolStore } from './bool-store';

const store = createBoolStore();

export const setFxBusy = store.set;

export const useFxBusy = store.use;
