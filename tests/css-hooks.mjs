/**
 * Test-only module hooks so the registration test can import the client entry
 * under plain Node. tsdown compiles CSS Modules at build time and the DSH Web
 * bundle for ui-primitives is a browser module-loader factory, so both are
 * replaced with inert stubs here.
 */
import { registerHooks } from 'node:module'

const PRIMITIVES_STUB = 'dsh-test-stub:ui-primitives'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@deepseek-ai/dsh-client-ui-primitives/client') {
      return { url: PRIMITIVES_STUB, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.module.css')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const cssText = ""; export const cssTagId = "test/tool-row.module.css"; export default {}',
      }
    }
    if (url === PRIMITIVES_STUB) {
      return {
        format: 'module',
        shortCircuit: true,
        source: [
          'export const DiffBlock = () => null;',
          'export const DisclosureRow = () => null;',
          'export const InspectButton = () => null;',
          'export const TextShimmer = () => null;',
          'export const diffTotals = () => ({ added: 0, removed: 0 });',
          'export const IconEditOutlineRegular = () => null;',
        ].join('\n'),
      }
    }
    return nextLoad(url, context)
  },
})
