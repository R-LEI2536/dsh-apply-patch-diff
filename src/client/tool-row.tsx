/**
 * Minimal port of the upstream `ui-tool` ToolRow for the `apply_patch` row.
 *
 * Only the branches an apply_patch (`variant: 'edit'`) row can reach are
 * kept: summary, per-file links, diff card, input/output card, error/stopped
 * states, and the Inspect pill. Markup, class names, and data attributes
 * follow the upstream component so the row looks and behaves the same.
 */
import { Fragment, memo, useCallback, useMemo, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import {
  DiffBlock, DisclosureRow, InspectButton, TextShimmer, diffTotals,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ContextMenuTriggerProps } from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { OpenFileOptions, UseDisclosure } from '@deepseek-ai/dsh-client-ui-chat/client'
import { CHAT_DIFF_MAX_LINES, type DiffCardModel } from './models/diff-card-model.ts'
import {
  FILE_TARGET_MOVE, FILE_TARGET_SEPARATOR, formatToolBody,
  type ToolRowFileTarget, type ToolRowState,
} from './models/tool-call-model.ts'
import { diffBlockLabels } from './models/primitive-labels.ts'
import css from './tool-row.module.css'

const VARIANT = 'edit'

export interface ApplyPatchToolRowProps {
  /** Subscribe here, where the row owns its expanded body. */
  useDisclosure: UseDisclosure
  t: TranslateNS<'conversation'>
  /** Wire tool name for tool-owned styling layered over the generic variant. */
  toolName: string
  icon: ReactNode
  title: string
  summary: string
  /** Original argument JSON formatted only while the row is expanded. */
  bodyRaw?: string | null | undefined
  /** Flattened result text for the expanded Output section; null/absent = no output section. */
  output?: string | null | undefined
  /** First error line for rows without an exit status capsule; null/absent keeps the ordinary summary. */
  errorSummary?: string | null | undefined
  /** Diff card with inline totals colored on header hover and while expanded. */
  diff?: DiffCardModel | null | undefined
  state: ToolRowState
  /** Recorded file target or a supported argument fallback. */
  filePath?: string | undefined
  /** Open the path (already cwd-resolved). */
  onOpenFile?: ((path: string, options?: OpenFileOptions) => void) | undefined
  /** File gesture bindings supplied by the owning tool view. */
  fileContextMenuProps?: ContextMenuTriggerProps | undefined
  /** Files a patch row names; links replace the summary text when openable. */
  fileTargets?: readonly ToolRowFileTarget[] | undefined
  /** File gesture bindings for one `fileTargets` path. */
  fileTargetContextMenuProps?: ((path: string) => ContextMenuTriggerProps) | undefined
  /**
   * Jump to this call in the trajectory view: a hover-revealed Inspect pill
   * over the expanded body. Absent = no affordance.
   */
  inspect?: (() => void) | undefined
}

interface FileTargetLinkProps {
  label: string
  path: string
  onOpenFile: (path: string, options?: OpenFileOptions) => void
  contextMenuProps: ContextMenuTriggerProps | undefined
  onLinkKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

/** One openable file inside a multi-file summary; activating it never toggles the row. */
function FileTargetLink({ label, path, onOpenFile, contextMenuProps, onLinkKeyDown }: FileTargetLinkProps) {
  return (
    <button
      type="button"
      className={css.fileTargetLink}
      {...contextMenuProps}
      onClick={(event) => {
        event.stopPropagation()
        onOpenFile(path)
      }}
      onKeyDown={(event) => {
        onLinkKeyDown(event)
        contextMenuProps?.onKeyDown?.(event)
      }}
    >
      {label}
    </button>
  )
}

/**
 * Name a row state for the visually hidden label beside color-only running and settlement cues.
 * @param state - row lifecycle state.
 * @param t - conversation-namespace translator.
 * @returns the localized state, or null for a successful call.
 */
export function stateStatus(state: ToolRowState, t: TranslateNS<'conversation'>): string | null {
  switch (state) {
    case 'preparing': return t('row.preparing')
    case 'running': return t('row.running')
    case 'error': return t('row.failed')
    case 'stopped': return t('row.stopped')
    default: return null
  }
}

/**
 * Render one apply_patch summary row and its lazily mounted expanded body.
 * While the call is dispatched but unsettled, only a derived diff preview
 * makes the row expandable; invalid or incomplete patches keep it collapsed.
 * Settled rows keep the upstream args/output fallback.
 * @param props - tool state, summary, output, diff preview, and navigation callbacks.
 * @returns the tool disclosure.
 */
export const ToolRow = memo(function ToolRow({
  t,
  toolName,
  icon,
  title,
  summary,
  bodyRaw,
  output,
  errorSummary,
  diff,
  state,
  filePath,
  onOpenFile,
  fileContextMenuProps,
  fileTargets,
  fileTargetContextMenuProps,
  inspect,
  useDisclosure,
}: ApplyPatchToolRowProps) {
  const { expanded, toggle: toggleExpand } = useDisclosure()
  const diffLabels = useMemo(() => diffBlockLabels(t), [t])
  const diffBody = diff ?? null
  const inputRaw = bodyRaw ?? null
  const outputText = output ?? null
  const card = diffBody
  const expandable = state !== 'preparing' && (
    card !== null || outputText !== null || (inputRaw !== null && state !== 'running')
  )
  const open = expanded && expandable
  const bodyText = useMemo(
    () => open && card === null && inputRaw !== null ? formatToolBody(VARIANT, inputRaw) : null,
    [card, inputRaw, open],
  )
  const status = stateStatus(state, t)
  const running = state === 'running' || state === 'preparing'
  // Generic failures retain their first result line.
  const failureLine = state === 'error' ? errorSummary ?? summary : null
  const summaryText = failureLine ?? summary
  // Diff totals remain visible after the optional summary suffix.
  const diffStat = useMemo(() => diffBody === null ? null : diffTotals(diffBody.card.diffs), [diffBody])
  const settledWithCue = state === 'error' || state === 'stopped'
  const totals = settledWithCue ? null : diffStat
  const openFile = useMemo(() => filePath !== undefined && onOpenFile !== undefined && !settledWithCue
    ? (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation()
      onOpenFile(filePath)
    }
    : undefined, [filePath, onOpenFile, settledWithCue])
  // Per-file links appear only on a successful result: TextShimmer accepts no
  // buttons, so running and failed rows keep the plain summary text.
  const openTarget = state === 'ok' && fileTargets?.some(target => target.filePath !== undefined) === true
    ? onOpenFile : undefined
  // Keep Enter/Space on the focused path link from bubbling to the row's
  // keydown handler, which would preventDefault() the key and toggle expand
  // instead of activating the link.
  const summaryLinkKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
  }, [])
  const collapsedContent = useMemo(() => summaryText !== '' && (
    /* An empty summary drops the separator with it (a row that is only its title shows no trailing dot). */
    <>
      <span className={css.sep} data-shimmer-decoration aria-hidden />
      {fileTargets !== undefined && openTarget !== undefined ? (
        <span className={css.fileLinks}>
          {fileTargets.map((target, index) => (
            <Fragment key={target.id}>
              {index > 0 && FILE_TARGET_SEPARATOR}
              {target.from !== undefined && `${target.from}${FILE_TARGET_MOVE}`}
              {target.filePath === undefined ? target.label : (
                <FileTargetLink
                  label={target.label}
                  path={target.filePath}
                  onOpenFile={openTarget}
                  contextMenuProps={fileTargetContextMenuProps?.(target.filePath)}
                  onLinkKeyDown={summaryLinkKeyDown}
                />
              )}
            </Fragment>
          ))}
        </span>
      ) : openFile !== undefined ? (
        <button
          type="button"
          className={css.fileLink}
          {...fileContextMenuProps}
          onClick={openFile}
          onKeyDown={(event) => {
            summaryLinkKeyDown(event)
            fileContextMenuProps?.onKeyDown?.(event)
          }}
        >
          <TextShimmer>{summaryText}</TextShimmer>
        </button>
      ) : (
        <span
          className={[
            css.summary,
            state === 'error' ? css.errorSummary : '',
            state === 'stopped' ? css.stoppedSummary : '',
          ].filter(Boolean).join(' ')}
        >
          <TextShimmer>{summaryText}</TextShimmer>
        </span>
      )}
      {totals !== null && (
        <TextShimmer className={`${css.summarySuffix} ${css.diffStat}`}>
          <span className={css.diffAdded}>{`+${totals.added}`}</span>{' '}<span className={css.diffRemoved}>{`-${totals.removed}`}</span>
        </TextShimmer>
      )}
    </>
  ), [summaryLinkKeyDown, fileContextMenuProps, openFile, fileTargets, openTarget,
    fileTargetContextMenuProps, state, totals, summaryText])
  const expandedContent = useMemo(() => open ? (
    <div className={css.bodyWrap}>
      {diffBody !== null
        ? (
          <>
            <DiffBlock {...diffBody.card} labels={diffLabels} maxLines={CHAT_DIFF_MAX_LINES} className={css.diffBody} />
            {state === 'error' && outputText !== null && (
              <div className={css.ioCard}>
                <div className={css.ioSection}>
                  <span className={css.ioLabel}>{t('row.output')}</span>
                  <span className={css.ioText} data-error>{outputText}</span>
                </div>
              </div>
            )}
          </>
        )
        : (
          <>
            {(bodyText !== null || outputText !== null) && (
              <div className={css.ioCard}>
                {bodyText !== null && (
                  <div className={css.ioSection}>
                    <span className={css.ioLabel}>{t('row.input')}</span>
                    <span className={css.ioText}>{bodyText}</span>
                  </div>
                )}
                {bodyText !== null && outputText !== null && (
                  <span className={css.ioDivider} aria-hidden />
                )}
                {outputText !== null && (
                  <div className={css.ioSection}>
                    <span className={css.ioLabel}>{t('row.output')}</span>
                    <span className={css.ioText} data-error={state === 'error' || undefined}>
                      {outputText}
                    </span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      {inspect !== undefined && (
        <InspectButton label={t('row.inspect')} onClick={inspect} />
      )}
    </div>
  ) : undefined, [
    open, diffBody, diffLabels, inspect, t, bodyText, outputText, state,
  ])
  return (
    <div className={css.root} data-inspect-scope data-variant={VARIANT} data-tool={toolName} data-state={state}>
      {status !== null && <span className={css.visuallyHidden}>{status}</span>}
      <DisclosureRow
        rowClassName={css.row}
        leadingClassName={css.leading}
        titleClassName={css.title}
        icon={icon}
        title={title}
        running={running}
        open={open}
        expandable={expandable}
        expandOnRowClick
        keepContentWhenOpen
        onToggle={toggleExpand}
        collapsedContent={collapsedContent}
      >
        {expandedContent}
      </DisclosureRow>
    </div>
  )
})
