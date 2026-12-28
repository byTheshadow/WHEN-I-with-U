import React from 'react';
import { motif } from './isleExport.js';
export default function IsleMotif({ text }) {
  const kind = motif(text);
  if (!kind) return null;
  return <svg className="wi-motif" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'moon' ? <><path d="M21 4A12 12 0 1 0 28 23C17 26 10 13 21 4Z"/><path d="m23 8 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/></> :
      kind === 'flower' ? <><path d="M16 22v8m0-3q-7-6-10-3 3 5 10 3"/><path d="M16 7c-8-10-14 2-7 6-10 3-4 14 4 9 3 9 13 5 12-2 9-1 8-11 0-12-1-9-9-9-9-1Z"/><circle cx="17" cy="15" r="3"/></> :
      <><path d="M3 8h26v17H3Z M3 8l13 11L29 8 M3 25l9-9m17 9-9-9"/><path d="m13 6 3-3 3 3"/></>}
  </svg>;
}
