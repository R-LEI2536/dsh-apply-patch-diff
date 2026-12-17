import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PartialArguments } from '@deepseek-ai/dsh-util-values'
import type { PreparingToolCall, StartedToolCall, ToolResultNode } from '@deepseek-ai/dsh-client-ui-chat/client'
import { CHAT_DIFF_MAX_LINES, diffCardModel } from '../src/client/models/diff-card-model.ts'
import { patchPreviewDiffs, runningPatchDiffs } from '../src/client/models/patch-preview.ts'
import { toolRowModel } from '../src/client/models/tool-call-model.ts'

const ADD_UPDATE_PATCH = [
  '*** Begin Patch',
  '*** Add File: docs/new.md',
  '+hello',
  '*** Update File: src/a.ts',
  '@@',
  '-old',
  '+new',
  '*** End Patch',
].join('\n')

const MULTI_HUNK_PATCH = [
  '*** Begin Patch',
  '*** Update File: src/a.ts',
  '@@ first',
  '-line1',
  '+line1b',
  '@@ second',
  '-line2',
  '+line2b',
  '*** End Patch',
].join('\n')

const MOVE_PATCH = [
  '*** Begin Patch',
  '*** Update File: src/a.ts',
  '*** Move to: src/b.ts',
  '@@',
  '-x',
  '+y',
  '*** End Patch',
].join('\n')

const DELETE_ONLY_PATCH = [
  '*** Begin Patch',
  '*** Delete File: old.txt',
  '*** End Patch',
].join('\n')

const INVALID_PATCH = 'not a patch'
const INCOMPLETE_PATCH = '*** Begin Patch\n*** Add File: a.txt\n+hi'

const APPLIED_DIFFS = [{ path: 'applied.txt', oldText: 'before', newText: 'after' }]

const patchArgs = (input: string): string => JSON.stringify({ input })

const running = (argsRaw: string, over?: Partial<StartedToolCall>): StartedToolCall => ({
  phase: 'start',
  args: PartialArguments.fromText(argsRaw),
  callId: 'c1',
  name: 'apply_patch',
  argsRaw,
  turn: 1,
  step: 1,
  time: 1_000,
  subCalls: [],
  ...over,
})

const preparing = (argsRaw: string): PreparingToolCall => ({
  phase: 'preparing',
  args: PartialArguments.fromText(argsRaw),
  callId: 'c1',
  name: 'apply_patch',
  turn: 1,
  step: 1,
  time: 1_000,
  subCalls: [],
})

const settled = (over?: Partial<ToolResultNode>): ToolResultNode => {
  const call = over?.call === undefined ? { name: 'apply_patch', argsRaw: patchArgs(ADD_UPDATE_PATCH) } : over.call
  return {
    kind: 'tool-result',
    seq: 10,
    time: 2_000,
    callId: 'c1',
    name: call?.name ?? '',
    args: call === null ? PartialArguments.EMPTY : PartialArguments.fromText(call.argsRaw),
    call,
    callTime: 1_000,
    content: [{ type: 'text', text: 'Patch applied.' }],
    isError: false,
    meta: { diffs: APPLIED_DIFFS },
    subCalls: [],
    ...over,
  }
}

describe('patchPreviewDiffs', () => {
  it('derives additions and updates from a multi-file patch', () => {
    assert.deepEqual(patchPreviewDiffs(ADD_UPDATE_PATCH), [
      { path: 'docs/new.md', oldText: null, newText: 'hello\n' },
      { path: 'src/a.ts', oldText: 'old', newText: 'new' },
    ])
  })

  it('merges every hunk of an update into one diff', () => {
    assert.deepEqual(patchPreviewDiffs(MULTI_HUNK_PATCH), [
      { path: 'src/a.ts', oldText: 'line1\nline2', newText: 'line1b\nline2b' },
    ])
  })

  it('previews a move by its source path, as the Host presenter does', () => {
    assert.deepEqual(patchPreviewDiffs(MOVE_PATCH), [
      { path: 'src/a.ts', oldText: 'x', newText: 'y' },
    ])
    const model = toolRowModel('apply_patch', running(patchArgs(MOVE_PATCH)), '/w/app')
    assert.equal(model.summary, 'src/a.ts → src/b.ts')
    // Relative paths stay unopenable before a successful result, matching upstream.
    assert.deepEqual(model.fileTargets, [{ id: 2, from: 'src/a.ts', label: 'src/b.ts', filePath: undefined }])
  })

  it('returns null for a deletion-only patch', () => {
    assert.equal(patchPreviewDiffs(DELETE_ONLY_PATCH), null)
  })

  it('returns null for malformed or incomplete syntax', () => {
    assert.equal(patchPreviewDiffs(INVALID_PATCH), null)
    assert.equal(patchPreviewDiffs(INCOMPLETE_PATCH), null)
    assert.equal(patchPreviewDiffs('*** Begin Patch\n*** Update File: a.ts\n*** End Patch'), null)
  })
})

describe('runningPatchDiffs', () => {
  it('previews a dispatched call whose input argument is complete', () => {
    assert.deepEqual(runningPatchDiffs(running(patchArgs(ADD_UPDATE_PATCH))), [
      { path: 'docs/new.md', oldText: null, newText: 'hello\n' },
      { path: 'src/a.ts', oldText: 'old', newText: 'new' },
    ])
  })

  it('returns null for preparing calls even with complete arguments', () => {
    assert.equal(runningPatchDiffs(preparing(patchArgs(ADD_UPDATE_PATCH))), null)
  })

  it('returns null when the input argument is missing or incomplete', () => {
    assert.equal(runningPatchDiffs(running('{"input":"*** Begin Patch')), null)
    assert.equal(runningPatchDiffs(running('{}')), null)
  })

  it('returns null for deletion-only and invalid patches', () => {
    assert.equal(runningPatchDiffs(running(patchArgs(DELETE_ONLY_PATCH))), null)
    assert.equal(runningPatchDiffs(running(patchArgs(INVALID_PATCH))), null)
  })
})

describe('diffCardModel', () => {
  it('shows the running preview while the call is dispatched', () => {
    const card = diffCardModel(running(patchArgs(ADD_UPDATE_PATCH)))
    assert.deepEqual(card, {
      card: {
        diffs: [
          { path: 'docs/new.md', oldText: null, newText: 'hello\n' },
          { path: 'src/a.ts', oldText: 'old', newText: 'new' },
        ],
      },
    })
    assert.equal(CHAT_DIFF_MAX_LINES, 9)
  })

  it('hides the running preview for invalid, incomplete, or delete-only patches', () => {
    assert.equal(diffCardModel(running(patchArgs(INVALID_PATCH))), null)
    assert.equal(diffCardModel(running(patchArgs(INCOMPLETE_PATCH))), null)
    assert.equal(diffCardModel(running(patchArgs(DELETE_ONLY_PATCH))), null)
    assert.equal(diffCardModel(running('{"input":"*** Begin Patch')), null)
    assert.equal(diffCardModel(preparing(patchArgs(ADD_UPDATE_PATCH))), null)
  })

  it('uses result metadata after settlement instead of the running preview', () => {
    assert.deepEqual(diffCardModel(settled()), { card: { diffs: APPLIED_DIFFS } })
    const withPreviewArgs = settled({ call: { name: 'apply_patch', argsRaw: patchArgs(ADD_UPDATE_PATCH) } })
    assert.deepEqual(diffCardModel(withPreviewArgs), { card: { diffs: APPLIED_DIFFS } })
  })

  it('never falls back to the running preview once settled without metadata', () => {
    assert.equal(diffCardModel(settled({ meta: undefined })), null)
    assert.equal(diffCardModel(settled({ meta: { diffs: [] } })), null)
    assert.equal(diffCardModel(settled({ meta: { diffs: 'nope' } })), null)
    assert.equal(diffCardModel(settled({ meta: {} })), null)
  })

  it('returns null for error and interrupted results', () => {
    assert.equal(diffCardModel(settled({ isError: true })), null)
    assert.equal(diffCardModel(settled({ isError: true, error: { name: 'ToolError', code: 'interrupted' } })), null)
  })

  it('keeps applied metadata on a stopped-after-partial-apply result', () => {
    const stopped = settled({
      meta: { stopped: true, diffs: APPLIED_DIFFS },
      content: [{ type: 'text', text: 'Patch stopped after 1 of 2 operations.\nFailed: denied' }],
    })
    assert.deepEqual(diffCardModel(stopped), { card: { diffs: APPLIED_DIFFS } })
    const model = toolRowModel('apply_patch', stopped, '/w/app')
    assert.equal(model.state, 'error')
    assert.equal(model.errorSummary, 'Patch stopped after 1 of 2 operations.')
  })

  it('returns null for child dispatches', () => {
    assert.equal(diffCardModel(running(patchArgs(ADD_UPDATE_PATCH), { parentCallId: 'parent' })), null)
    assert.equal(diffCardModel(settled({ parentCallId: 'parent' })), null)
  })
})

describe('toolRowModel states and summary', () => {
  it('summarizes the files a complete patch names while running', () => {
    const model = toolRowModel('apply_patch', running(patchArgs(ADD_UPDATE_PATCH)), '/w/app')
    assert.equal(model.variant, 'edit')
    assert.equal(model.titleKey, 'tool.title.applyPatch')
    assert.equal(model.summary, 'docs/new.md, src/a.ts')
    assert.equal(model.state, 'running')
    assert.equal(model.filePath, undefined)
    assert.deepEqual(model.fileTargets, [
      { id: 2, label: 'docs/new.md', filePath: undefined },
      { id: 4, label: 'src/a.ts', filePath: undefined },
    ])
  })

  it('uses the error first line for the failed state', () => {
    const block = settled({
      isError: true,
      content: [{ type: 'text', text: 'Patch failed: conflict\nline two' }],
      meta: undefined,
    })
    const model = toolRowModel('apply_patch', block)
    assert.equal(model.state, 'error')
    assert.equal(model.errorSummary, 'Patch failed: conflict')
    assert.equal(model.output, 'Patch failed: conflict\nline two')
  })

  it('uses the stopped state for an interrupted call', () => {
    const block = settled({
      isError: true,
      content: [],
      error: { name: 'ToolError', code: 'interrupted' },
      meta: undefined,
    })
    const model = toolRowModel('apply_patch', block)
    assert.equal(model.state, 'stopped')
    assert.equal(model.output, 'ToolError: interrupted')
  })

  it('uses the ok state for a settled apply_patch result', () => {
    const model = toolRowModel('apply_patch', settled())
    assert.equal(model.state, 'ok')
    assert.equal(model.summary, 'docs/new.md, src/a.ts')
  })
})
