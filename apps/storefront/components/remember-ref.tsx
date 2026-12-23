'use client';

import { useEffect } from 'react';
import { rememberRef } from '@/lib/ref';

/** Remembers which post brought this buyer. */
export function RememberRef() {
  useEffect(rememberRef, []);
  return null;
}
