/**
 * Running diff preview for `apply_patch` calls, derived from the complete
 * `input` argument with the same parser the executor uses.
 *
 * Mirrors the Host-side `presentPatchCall`: additions preview as whole-file
 * creates, updates merge every hunk's removed/added lines, and deletions have
 * no preview text. Invalid or incomplete syntax yields no preview.
 */
import { parsePatch, PatchParseError, type PatchOperation } from '@deepseek-ai/dsh-fs-patch'
import type { ToolCallBlock } from '@deepseek-ai/dsh-client-ui-chat/client'
import type { DiffHunk } from '@deepseek-ai/dsh-client-ui-primitives/client'

/**
 * Derive the diff hunks a complete patch string will apply.
 * @param patch - raw `apply_patch` input argument.
 * @returns the preview hunks, or null for invalid syntax or a deletion-only patch.
 */
export function patchPreviewDiffs(patch: string): DiffHunk[] | null {
  let operations: PatchOperation[]
  try {
    operations = parsePatch(patch)
  } catch (error) {
    if (!(error instanceof PatchParseError)) throw error
    return null
  }
  const diffs = operations.flatMap((operation): DiffHunk[] => {
    const path = operation.path
    switch (operation.kind) {
      case 'add':
        return [{ path, oldText: null, newText: operation.content }]
      case 'delete':
        // A deletion has no preview text, matching presentPatchCall.
        return []
      case 'update':
        return [{
          path,
          oldText: operation.hunks.flatMap(hunk => hunk.oldLines).join('\n') || null,
          newText: operation.hunks.flatMap(hunk => hunk.newLines).join('\n'),
        }]
      default:
        return []
    }
  })
  return diffs.length === 0 ? null : diffs
}

/**
 * Derive the running preview for a dispatched `apply_patch` call. Only the
 * `start` phase (arguments complete, result not yet settled) is previewed;
 * preparation and settled blocks return null.
 * @param block - preparing, dispatched, or settled Tool block.
 * @returns the preview hunks, or null when unavailable.
 */
export function runningPatchDiffs(block: ToolCallBlock): DiffHunk[] | null {
  if ('kind' in block || block.phase !== 'start') return null
  if (!block.args.complete('input')) return null
  const patch = block.args.text('input')
  if (patch === undefined) return null
  return patchPreviewDiffs(patch)
}
