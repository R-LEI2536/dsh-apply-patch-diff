/**
 * Client half: shadow the `apply_patch` entry of the keyed
 * `tool.call.toolview` slot with the diff-preview row.
 *
 * The slot is declared by the built-in Tool UI, so this entry only waits for
 * its declaration and registers one keyed cell at priority -1 (lowest renders,
 * shadowing the default-priority built-in entry for the same key). Other tool
 * rows, including `edit` and `write`, and the approval dialog stay untouched.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
// Type-only: pull the host/client service augmentations and slot declarations
// into the program. These erase at build time and create no module requests.
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
import type {} from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-tool/client'
import { ApplyPatchRow } from './apply-patch-row.tsx'
import { toolFileInject } from './file-menu.ts'
import { CONVERSATION_NS } from './locale.ts'
import { cssTagId, cssText } from './tool-row.module.css'

/** Required services: the slot registry and the live Session directory reader. */
export const inject = ['slots', 'sessions']

/**
 * Client plugin body: register the apply_patch row at the lowest shadowing
 * priority for the keyed `tool.call.toolview` cell.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => {
    if (typeof document === 'undefined') return () => {}
    if (document.querySelector(`style[data-plugin-css="${cssTagId}"]`) !== null) return () => {}
    const tag = document.createElement('style')
    tag.dataset.plugin = 'dsh-apply-patch-diff'
    tag.dataset.pluginCss = cssTagId
    tag.textContent = cssText
    document.head.appendChild(tag)
    return () => { tag.remove() }
  }, 'dsh-apply-patch-diff: row styles')
  ctx.slots.inject('tool.call.toolview', () =>
    ctx.slots.register({
      name: 'tool.call.toolview',
      key: 'apply_patch',
      locale: CONVERSATION_NS,
      priority: -1,
      inject: toolFileInject(ctx),
    }, ApplyPatchRow))
}
