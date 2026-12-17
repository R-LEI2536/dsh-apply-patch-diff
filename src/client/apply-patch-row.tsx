/**
 * The apply_patch tool row: the upstream FileMutationRow with a running diff
 * preview. Registered only for the `apply_patch` key of `tool.call.toolview`
 * at priority -1, which shadows the built-in FileMutationRow entry for that
 * key; `edit` and `write` remain on the upstream registration.
 */
import { useCallback } from 'react'
import { IconEditOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import type { ToolFileInjected } from './file-menu.ts'
import { diffCardModel } from './models/diff-card-model.ts'
import { toolRowModel } from './models/tool-call-model.ts'
import { ToolRow } from './tool-row.tsx'

type ApplyPatchRowProps = ToolCallViewProps & ToolFileInjected & PropsLocale<'conversation'>

const FILE_MUTATION_ICON = <IconEditOutlineRegular size={14} />

/**
 * Shows the patch's files through preparation, approval, execution, and
 * settlement. A dispatched call with a valid, complete patch argument is
 * expandable to preview the diff it is about to apply; once settled, the
 * applied diffs from result metadata take over.
 */
export function ApplyPatchRow({
  toolName, block, cwd, home, openFile, useContextMenu, sessionId, resolveFilePath, inspect, useDisclosure, t,
}: ApplyPatchRowProps) {
  const { getTriggerProps } = useContextMenu()
  const model = toolRowModel(toolName, block, cwd, home)
  const path = model.filePath
  const diff = diffCardModel(block)
  const fileTargetContextMenuProps = useCallback((target: string) => getTriggerProps(() => ({
    kind: 'file', value: { sessionId, path: resolveFilePath(target) },
  })), [getTriggerProps, resolveFilePath, sessionId])
  return (
    <ToolRow
      fileContextMenuProps={getTriggerProps(path === undefined ? undefined : () => ({
        kind: 'file', value: { sessionId, path: resolveFilePath(path) },
      }))}
      useDisclosure={useDisclosure}
      t={t}
      toolName={toolName}
      icon={FILE_MUTATION_ICON}
      title={t(model.titleKey)}
      summary={model.summary}
      output={model.output}
      errorSummary={model.errorSummary}
      diff={diff}
      state={model.state}
      filePath={model.filePath}
      fileTargets={model.fileTargets}
      fileTargetContextMenuProps={fileTargetContextMenuProps}
      onOpenFile={openFile}
      inspect={inspect}
      bodyRaw={model.bodyRaw}
    />
  )
}
