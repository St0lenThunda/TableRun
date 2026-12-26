/**
 * @file vue-i18n.d.ts
 * @description Module augmentation binding `vue-i18n`'s `DefineLocaleMessage`
 * to TableRun's canonical `MessageSchema` so all `$t(...)` and `t(...)` calls
 * are strictly type-checked at compile time.
 */

import type { MessageSchema } from './schema';

declare module 'vue-i18n' {
  /**
   * Augments global vue-i18n message schema with TableRun's English/Spanish catalog keys.
   */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface DefineLocaleMessage extends MessageSchema {}
}
