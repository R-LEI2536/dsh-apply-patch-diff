/**
 * Type declarations for the CSS Modules virtual module emitted by the
 * tsdown build: its compiled stylesheet text/tag id plus the class map.
 */
declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>
  export const cssText: string
  export const cssTagId: string
  export default classes
}
