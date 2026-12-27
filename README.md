# dsh-apply-patch-diff

Let the `apply_patch` row in the DSH Web conversation expand to show the diff
the patch is about to apply — including while the call is waiting for
approval.

## Why

The built-in `apply_patch` row shows only an "edit" line with the files the
patch names. Expanding it shows raw JSON arguments (or nothing at all while
arguments are still arriving), so a user asked to approve an `apply_patch`
call cannot see what will actually change in each file. The approval dialog
is intentionally left untouched.

## What it does

- Registers one component in the keyed `tool.call.toolview` slot under the
  `apply_patch` key with `priority: -1`, shadowing the built-in `apply_patch`
  row at priority 0 (the slot rejects two entries for the same key at the
  same priority). No upstream source or approval dialog changes are involved.
- Keeps the built-in row's behavior: the "编辑" title, the file summary and
  per-file links for multi-file patches, `preparing` / `running` / `ok` /
  `error` / `stopped` states, applied diffs from `meta.diffs` after
  settlement, inline expand/collapse, and the Inspect pill.
- While the call is dispatched (phase `start`, e.g. waiting for approval) and
  the `input` argument is complete, parses the patch with
  `@deepseek-ai/dsh-fs-patch` and derives a diff preview:
  - add file → `oldText: null`, `newText: content`;
  - update file → merge each hunk's removed/added lines;
  - delete file → no preview text (matching the Host-side
    `presentPatchCall`);
  - a move previews by its source path, as the Host presenter does.
- The row becomes expandable when a preview exists and shows it through the
  shared `DiffBlock` (9-line fold, "展开剩余"). Incomplete or invalid patches
  keep the row collapsed. After settlement the running preview is never used
  in place of the actual result metadata.
- `edit`, `write`, and every other tool row stay on the upstream
  registrations. The approval dialog is unchanged.

## Install

### From GitHub

```sh
dsh plugin --profile web add github:R-LEI2536/dsh-apply-patch-diff
```

The built `lib/client.js` is committed to this repository, so the install needs
no build step on your machine.

### From a local directory

Install the directory as a local bundle (for example via **Plugins** → **Add
plugin**, or `plugin_manager` `install_bundle` with this directory as the
target). The `cordis.patch.yml` inserts the plugin row, and the built
`lib/client.js` is served by the Web client.

To roll back, disable or remove the bundle; nothing else is modified.

## Build and test

```sh
pnpm install
pnpm test        # pure-model unit tests
pnpm typecheck
pnpm build       # emits lib/client.js
```

## Trade-off

The `apply_patch` row is now maintained by this plugin. If upstream later
changes the appearance or behavior of the `apply_patch` row, this plugin will
not pick that up automatically. If upstream starts exporting a reusable row
component, this plugin can shrink to just the diff-preview derivation.

## Compatibility

This version (0.1.2) is built and tested against DSH `0.4.0-rc.1`. Its
`engines.dsh` range is `^0.3.0-rc.2 || ^0.4.0-rc.1`, so it also covers the
earlier `0.3.0-rc.2` / `0.3.0-rc.3` / `0.3.0-rc.4` runtimes in the same 0.3.0
line. Other DSH versions (for example `0.2.2-rc.3` or `0.5.0`) are rejected by
the DSH plugin compatibility gate.
