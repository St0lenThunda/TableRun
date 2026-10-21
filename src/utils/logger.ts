/**
 * @file logger.ts
 * @description Centralized, production-safe logging utility for the TableRun application.
 * Adheres to the Spectral Suite architecture by wrapping all logging operations,
 * allowing global log level suppression in production and clean diagnostic tracing in development.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LoggerOptions {
  /** The system module or component name for prefixing log statements */
  context: string;
}

/**
 * Global log level threshold. In production mode (import.meta.env.PROD),
 * only warnings and errors are typically emitted to avoid leaking telemetry.
 */
let isProduction = false;
try {
  isProduction = Boolean(import.meta.env?.PROD);
} catch {
  isProduction = false;
}

/**
 * Creates a scoped logger instance with context-aware prefixing.
 *
 * @param context - Name of the subsystem (e.g., 'BracketEngine', 'TableScheduler', 'DexieDB')
 * @returns An object with debug, info, warn, and error methods
 */
export function createLogger(context: string) {
  const prefix = `[TableRun:${context}]`;

  return {
    /**
     * Diagnostic tracing for deep engineering inspection.
     * Silent in production builds.
     *
     * @param message - Diagnostic message
     * @param args - Additional contextual arguments or objects
     */
    debug(message: string, ...args: unknown[]): void {
      if (!isProduction) {
        // eslint-disable-next-line no-console
        console.debug(`${prefix} 🔍 ${message}`, ...args);
      }
    },

    /**
     * Informational operational events (e.g., match started, bracket seeded).
     *
     * @param message - Operational message
     * @param args - Additional contextual arguments
     */
    info(message: string, ...args: unknown[]): void {
      if (!isProduction) {
        // eslint-disable-next-line no-console
        console.info(`${prefix} ℹ️ ${message}`, ...args);
      }
    },

    /**
     * Warning conditions that require operator awareness but do not halt tournament flow.
     *
     * @param message - Warning message
     * @param args - Warning details
     */
    warn(message: string, ...args: unknown[]): void {
      // eslint-disable-next-line no-console
      console.warn(`${prefix} ⚠️ ${message}`, ...args);
    },

    /**
     * Critical failure events (e.g., database transaction failure, invalid bracket route).
     *
     * @param message - Error message
     * @param args - Error details
     */
    error(message: string, ...args: unknown[]): void {
      // eslint-disable-next-line no-console
      console.error(`${prefix} 🚨 ${message}`, ...args);
    },
  };
}

/** Default singleton logger for root-level TableRun events */
export const logger = createLogger('Core');
