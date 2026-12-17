/**
 * Pure diff-card derivation for the `apply_patch` row: a running preview from
 * the complete patch argument while the call is dispatched, then the applied
 * diffs recorded in result metadata once it settles.
 *
 * Adapted from the upstream dsh-client-ui-tool `models/diff-card-model.ts`.
 */
import type { DiffBlockProps, DiffHunk } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ToolCallBlock } from '@deepseek-ai/dsh-client-ui-chat/client'
import { runningPatchDiffs } from './patch-preview.ts'

/** Room for a path, one removed/added pair, and three context lines on each side. */
export const CHAT_DIFF_MAX_LINES = 9

/**
 * The {@link DiffBlock} props this derivation owns. Picked off the primitive's
 * props so the two stay in step; `maxLines`/`className` belong to each render
 * site.
 */
export interface DiffCardModel {
  /**
   * The props {@link DiffBlock} draws. Held as a nested object so a render site
   * spreads exactly the primitive's own surface and can never leak a
   * neighbouring field into it.
   */
  card: Pick<DiffBlockProps, 'diffs'>
}

/**
 * Narrow opaque result metadata's `diffs` to well-formed hunks.
 * @param diffs - the metadata field to validate.
 * @returns the validated hunks, or null when the payload is not usable.
 */
function narrowDiffs(diffs: unknown): DiffHunk[] | null {
  if (!Array.isArray(diffs) || diffs.length === 0) return null
  const out: DiffHunk[] = []
  for (const hunk of diffs) {
    if (typeof hunk !== 'object' || hunk === null) return null
    const { path, oldText, newText } = hunk as Record<string, unknown>
    if (typeof path !== 'string') return null
    if (oldText !== null && typeof oldText !== 'string') return null
    if (typeof newText !== 'string') return null
    out.push({ path, oldText, newText })
  }
  return out
}

function appliedDiffs(meta: unknown): DiffHunk[] | 'empty' | null {
  if (typeof meta !== 'object' || meta === null || Array.isArray(meta)) return null
  const diffs = (meta as Record<string, unknown>).diffs
  if (!Array.isArray(diffs)) return null
  if (diffs.length === 0) return 'empty'
  return narrowDiffs(diffs)
}

/**
 * Derive the diff card for one `apply_patch` call. A dispatched call shows the
 * patch it is about to apply when the complete `input` argument parses and
 * names an addition or update; a settled call shows only the applied diffs its
 * result metadata records (never the running preview).
 * @param block - running or settled Tool block.
 * @returns the diff-card props, or null when there is nothing to show.
 */
export function diffCardModel(block: ToolCallBlock): DiffCardModel | null {
  if (block.parentCallId !== undefined) return null
  if (!('kind' in block)) {
    const preview = runningPatchDiffs(block)
    return preview === null ? null : { card: { diffs: preview } }
  }
  if (block.isError) return null
  const applied = appliedDiffs(block.meta)
  return applied === null || applied === 'empty' ? null : { card: { diffs: applied } }
}
