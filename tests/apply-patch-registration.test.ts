import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { apply, inject } from '../src/client/index.ts'
import { ApplyPatchRow } from '../src/client/apply-patch-row.tsx'

describe('client registration', () => {
  it('registers only apply_patch at priority -1 and disposes with the slot injection', () => {
    const injected: string[] = []
    const registered: Array<{ options: Record<string, unknown>; component: unknown }> = []
    let disposed = false
    const ctx = {
      effect(callback: () => (() => void) | undefined, label?: string) {
        assert.equal(label, 'dsh-apply-patch-diff: row styles')
        return callback()
      },
      slots: {
        inject(name: string, callback: () => () => void) {
          injected.push(name)
          return callback()
        },
        register(options: Record<string, unknown>, component: unknown) {
          registered.push({ options, component })
          return () => { disposed = true }
        },
      },
      sessions: {},
    }

    apply(ctx as never)

    assert.deepEqual(inject, ['slots', 'sessions'])
    assert.deepEqual(injected, ['tool.call.toolview'])
    assert.equal(registered.length, 1)
    const { options, component } = registered[0]!
    assert.equal(options.name, 'tool.call.toolview')
    assert.equal(options.key, 'apply_patch')
    assert.equal(options.locale, 'conversation')
    assert.equal(options.priority, -1)
    assert.equal(typeof options.inject, 'function')
    assert.equal(component, ApplyPatchRow)

    const face = (options.inject as (sessionId: string) => { resolveFilePath(path: string): string })('s1')
    assert.equal(typeof face.resolveFilePath, 'function')
    assert.equal(disposed, false)
  })
})
