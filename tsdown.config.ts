/**
 * Client bundle build for dsh-apply-patch-diff.
 *
 * Emits the same lazy-CJS factory artifact the DSH Web module loader consumes
 * (`lib/client.js`). Only the shared browser platform modules stay external;
 * `@deepseek-ai/dsh-fs-patch` and the workspace-path helpers are inlined into
 * the bundle. CSS Modules are compiled with lightningcss and injected at
 * factory execution.
 *
 * Mirrors the config from the sibling external plugins (dsh-reject-policy /
 * dsh-user-approval-mode) because the repository's shared preset
 * (`packages/client/tsdown.client.ts`) is not published.
 */
import { defineConfig } from 'tsdown'
import { readFile } from 'node:fs/promises'
import { transform } from 'lightningcss'
import { basename, resolve, dirname } from 'node:path'

const PLUGIN_ID = 'dsh-apply-patch-diff'

/**
 * Bare specifiers the browser module table answers for this bundle.
 * `react` and `react/jsx-runtime` come from the `ui-react` provider row;
 * `@deepseek-ai/dsh-client-ui-primitives/client` is the baseline primitives
 * row (its `/client` and bare ids resolve to the same bundle exports).
 */
const EXTERNAL = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/dsh-client-ui-primitives/client',
]

/** Virtual-id wrapper keeping module CSS away from tsdown's own CSS pipeline. */
const CSS_VIRTUAL_PREFIX = '\0dsh-css:'
const CSS_VIRTUAL_SUFFIX = '.mjs'

export default defineConfig({
  entry: {
    client: 'src/client/index.ts',
  },
  outDir: 'lib',
  format: 'cjs',
  platform: 'browser',
  target: 'es2023',
  sourcemap: true,
  clean: false,
  deps: {
    neverBundle: EXTERNAL,
  },
  define: {
    'process.env.NODE_ENV': '"production"',
    'import.meta.env.MODE': '"production"',
    'import.meta.env': '{"MODE":"production"}',
  },
  plugins: [
    {
      name: 'dsh-css-modules-inline',
      resolveId(source, importer) {
        if (!source.endsWith('.module.css')) return null
        const abs = importer ? resolve(dirname(importer), source) : source
        return CSS_VIRTUAL_PREFIX + abs + CSS_VIRTUAL_SUFFIX
      },
      async load(virtualId) {
        if (!virtualId.startsWith(CSS_VIRTUAL_PREFIX)) return null
        const fileId = virtualId.slice(CSS_VIRTUAL_PREFIX.length, -CSS_VIRTUAL_SUFFIX.length)
        this.addWatchFile(fileId)

        const source = await readFile(fileId)
        const { code, exports: cssExports } = transform({
          filename: fileId,
          code: source,
          cssModules: { pattern: '[hash]_[local]' },
          minify: true,
        })

        const classMap: Record<string, string> = {}
        // lightningcss hands back its CSS-module exports in a per-process order;
        // sort by local name so the emitted map is reproducible.
        const entries = Object.entries(cssExports || {}).sort(
          ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0),
        )
        for (const [local, exp] of entries) {
          classMap[local] = exp.name
        }

        const css = code.toString()
        const tagId = `${PLUGIN_ID}/${basename(fileId)}`

        // Style text is exported, not injected here: the plugin's apply() owns
        // the style element inside ctx.effect so unload/disposal removes it.
        return [
          `export const cssText = ${JSON.stringify(css)};`,
          `export const cssTagId = ${JSON.stringify(tagId)};`,
          `export default ${JSON.stringify(classMap)};`,
        ].join('\n')
      },
    },
  ],
  outputOptions: {
    entryFileNames: 'client.js',
    banner: `window.__ModuleLoader__.load({ id: "${PLUGIN_ID}", factory: (require) => {`,
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
  },
})
