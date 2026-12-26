/**
 * @file errorReporter.ts
 * @description Global client-side error capture and bounded diagnostics ring buffer (zero PII).
 * Captures Vue component errors, window.onerror, and unhandled Promise rejections for Friday-night support.
 */

import type { App } from 'vue';
import { logger } from './logger';

export interface ClientErrorRecord {
  id: string;
  timestamp: string;
  source: 'vue' | 'window' | 'promise';
  message: string;
  info?: string;
}

const MAX_ERROR_RECORDS = 50;
const recentErrors: ClientErrorRecord[] = [];
let installed = false;

function pushErrorRecord(source: ClientErrorRecord['source'], err: unknown, info?: string): void {
  const rawMsg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unexpected runtime error';
  const record: ClientErrorRecord = {
    id: `err-${Date.now()}-${recentErrors.length + 1}`,
    timestamp: new Date().toISOString(),
    source,
    message: rawMsg.slice(0, 300),
    info: info ? info.slice(0, 120) : undefined,
  };
  recentErrors.unshift(record);
  if (recentErrors.length > MAX_ERROR_RECORDS) {
    recentErrors.length = MAX_ERROR_RECORDS;
  }
  logger.error(`[ClientError:${source}] ${record.message}`, info || '');
}

/**
 * Installs global Vue, window, and unhandledrejection error hooks once.
 */
export function initGlobalErrorReporter(app: App): void {
  if (installed) return;
  installed = true;

  app.config.errorHandler = (err, _instance, info) => {
    pushErrorRecord('vue', err, info);
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('error', (event) => {
      pushErrorRecord('window', event.error || event.message, `${event.filename || ''}:${event.lineno || 0}`);
    });
    window.addEventListener('unhandledrejection', (event) => {
      pushErrorRecord('promise', event.reason);
    });
  }
}

/** Returns a snapshot of up to 50 recent runtime errors for support diagnostics. */
export function getRecentClientErrors(): ClientErrorRecord[] {
  return [...recentErrors];
}

/** Clears the in-memory client error buffer (primarily for tests). */
export function clearRecentClientErrors(): void {
  recentErrors.length = 0;
}
