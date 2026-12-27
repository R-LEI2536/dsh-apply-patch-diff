import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { toolFileInject } from '../src/client/file-menu.ts'

describe('tool file path resolution', () => {
  it('uses the working directory of the bound Session', () => {
    let bindingAsked = 0
    const ctx = {
      sessions: {
        binding(id: string) {
          bindingAsked += 1
          return id === 's1'
            ? { session: { workingDirectory: () => '/bound' } }
            : undefined
        },
        list: {
          getSnapshot: () => ({
            byId: { s1: { cwd: '/listed' } },
          }),
        },
      },
    }

    const face = toolFileInject(ctx as never)('s1' as never)

    assert.equal(face.resolveFilePath('src/a.txt'), '/bound/src/a.txt')
    assert.equal(bindingAsked, 1)
  })

  it('falls back to the listed catalog row without a bound Session', () => {
    const ctx = {
      sessions: {
        binding: () => undefined,
        list: {
          getSnapshot: () => ({
            byId: { s1: { cwd: '/listed' } },
          }),
        },
      },
    }

    const face = toolFileInject(ctx as never)('s1' as never)

    assert.equal(face.resolveFilePath('src/a.txt'), '/listed/src/a.txt')
  })
})
