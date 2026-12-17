/** Localized copy adapters for Cordis-free UI primitives used by the row. */
import type { DiffBlockLabels } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-ui-slots/client'

type T = TranslateNS<'conversation'>

/**
 * Build localized diff-card chrome labels.
 * @param t - Conversation locale seat.
 * @returns Diff-card chrome labels.
 */
export function diffBlockLabels(t: T): DiffBlockLabels {
  return {
    codeLabel: t('codeBlock.title'),
    wrapLabel: t('codeBlock.wrap'),
    unwrapLabel: t('codeBlock.unwrap'),
    copy: t('copy'),
    copied: t('copied'),
    collapseAria: t('diff.collapseAria'),
    expandAria: count => t('diff.expandAria', { count }),
    collapse: t('collapse'),
    expand: count => t('diff.expandRest', { count }),
  }
}
