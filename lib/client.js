window.__ModuleLoader__.load({
	id: "dsh-apply-patch-diff",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let _deepseek_ai_dsh_client_ui_primitives_client = require("@deepseek-ai/dsh-client-ui-primitives/client");
		let react_jsx_runtime = require("react/jsx-runtime");
		// node_modules/.pnpm/@deepseek-ai+dsh-fs-patch@0.3.0-rc.4_@deepseek-ai+cordis@4.2.1/node_modules/@deepseek-ai/dsh-fs-patch/lib/index.js
		/**
		* Batch parser following OpenAI Codex rust-v0.158.0 parser.rs and streaming_parser.rs.
		* Adapted into a pure TypeScript parser with original-input diagnostics and no environment routing.
		* Copyright 2025 OpenAI. Apache-2.0 portions and modification notice: ../LICENSE.
		*/
		const BEGIN = "*** Begin Patch";
		const END = "*** End Patch";
		const EOF = "*** End of File";
		const MOVE = "*** Move to: ";
		const ADD = "*** Add File: ";
		const DELETE = "*** Delete File: ";
		const UPDATE = "*** Update File: ";
		/** Rust uses Unicode White_Space (all in the BMP); JavaScript trim also removes BOM. */
		const WHITE_SPACE$1 = /\p{White_Space}/u;
		/** Syntax failure with a one-based line in the original input, including any wrapper. */
		var PatchParseError = class extends Error {
			lineNumber;
			reason;
			constructor(lineNumber, reason) {
				super(`Invalid patch at line ${lineNumber}: ${reason}`);
				this.lineNumber = lineNumber;
				this.reason = reason;
				this.name = "PatchParseError";
			}
		};
		/** Scan the ends to avoid regex backtracking over long interior whitespace. */
		function trim(value) {
			let start = 0;
			while (start < value.length && WHITE_SPACE$1.test(value.charAt(start))) start++;
			return trimEnd(value.slice(start));
		}
		function trimEnd(value) {
			let end = value.length;
			while (end > 0 && WHITE_SPACE$1.test(value.charAt(end - 1))) end--;
			return value.slice(0, end);
		}
		function patchLines(patch) {
			const offset = patch.slice(0, patch.length - patch.replace(/^\p{White_Space}+/u, "").length).split("\n").length - 1;
			let lines = trim(patch).split(/\r?\n/u).map((text, index) => ({
				text,
				number: offset + index + 1
			}));
			const first = lines[0];
			const last = lines.at(-1);
			if ([
				"<<EOF",
				"<<'EOF'",
				"<<\"EOF\""
			].includes(first.text) && last.text.endsWith("EOF") && lines.length >= 4) lines = lines.slice(1, -1);
			const start = lines[0];
			const end = lines.at(-1);
			if (trim(start.text) !== BEGIN) throw new PatchParseError(start.number, `Expected '${BEGIN}'`);
			if (trim(end.text) !== END) throw new PatchParseError(end.number, `Expected '${END}'`);
			return lines.map((line, index) => index < lines.length - 1 ? {
				...line,
				text: line.text.replace(/\r$/u, "")
			} : line);
		}
		function emptyHunk(hunk) {
			return hunk.oldLines.length === 0 && hunk.newLines.length === 0;
		}
		function ensureUpdate(operation, lineNumber) {
			if (operation?.kind !== "update") return;
			const last = operation.hunks.at(-1);
			if (last === void 0) throw new PatchParseError(operation.lineNumber, `Update for '${operation.path}' requires at least one hunk`);
			if (emptyHunk(last)) throw new PatchParseError(lineNumber, "Update hunk must contain context, added, or removed lines");
		}
		function newHunk(lineNumber) {
			return {
				lineNumber,
				oldLines: [],
				newLines: [],
				isEndOfFile: false
			};
		}
		function readUpdate(operation, line) {
			const text = trimEnd(line.text);
			const previous = operation.hunks.at(-1);
			const marker = text === "@@" || text.startsWith("@@ ");
			if (previous?.isEndOfFile) {
				if (text === "") return;
				if (!marker) throw new PatchParseError(line.number, "Expected '@@' after '*** End of File'");
			}
			if (previous === void 0 && operation.moveTo === void 0 && text.startsWith(MOVE)) {
				operation.moveTo = text.slice(13);
				return;
			}
			if (marker) {
				if (previous !== void 0 && emptyHunk(previous)) throw new PatchParseError(line.number, "Update hunk must contain context, added, or removed lines");
				const hunk = newHunk(line.number);
				if (text.startsWith("@@ ")) hunk.context = text.slice(3);
				operation.hunks.push(hunk);
				return;
			}
			if (text === EOF) {
				if (previous !== void 0) {
					if (emptyHunk(previous)) throw new PatchParseError(line.number, "Update hunk must contain context, added, or removed lines");
					previous.isEndOfFile = true;
				}
				return;
			}
			const prefix = line.text[0];
			if (line.text !== "" && prefix !== " " && prefix !== "+" && prefix !== "-") throw new PatchParseError(line.number, "Expected a context (' '), added ('+'), removed ('-') line, or '@@'");
			const hunk = previous ?? newHunk(line.number);
			if (previous === void 0) operation.hunks.push(hunk);
			const content = line.text.slice(1);
			if (prefix === "+") hunk.newLines.push(content);
			else if (prefix === "-") hunk.oldLines.push(content);
			else {
				hunk.oldLines.push(content);
				hunk.newLines.push(content);
			}
		}
		/**
		* Parse a complete Codex-style patch without reading or modifying files.
		* @param patch - patch text, optionally wrapped in a literal EOF heredoc.
		* @returns ordered, JSON-serializable operations; an empty patch returns an empty array.
		* @throws PatchParseError for malformed syntax or an unsupported Environment ID header.
		*/
		function parsePatch(patch) {
			const lines = patchLines(patch);
			const operations = [];
			let ended = false;
			for (const line of lines.slice(1)) {
				const operation = operations.at(-1);
				const header = operation?.kind === "update" && line !== lines.at(-1) ? trimEnd(line.text) : trim(line.text);
				if (ended && line !== lines.at(-1)) {
					if (trim(line.text) !== "") throw new PatchParseError(line.number, `Unexpected content after '${END}'`);
					continue;
				}
				if (header === END) {
					ensureUpdate(operation, line.number);
					ended = true;
				} else if (header.startsWith(ADD)) {
					ensureUpdate(operation, line.number);
					operations.push({
						kind: "add",
						path: header.slice(14),
						lineNumber: line.number,
						content: ""
					});
				} else if (header.startsWith(DELETE)) {
					ensureUpdate(operation, line.number);
					operations.push({
						kind: "delete",
						path: header.slice(17),
						lineNumber: line.number
					});
				} else if (header.startsWith(UPDATE)) {
					ensureUpdate(operation, line.number);
					operations.push({
						kind: "update",
						path: header.slice(17),
						lineNumber: line.number,
						hunks: []
					});
				} else if (operations.length === 0 && header.startsWith("*** Environment ID:")) throw new PatchParseError(line.number, "Environment ID headers are unsupported; the caller selects the filesystem provider");
				else if (operation?.kind === "add" && line.text.startsWith("+")) operation.content += `${line.text.slice(1)}\n`;
				else if (operation?.kind === "update") readUpdate(operation, line);
				else throw new PatchParseError(line.number, "Expected an Add File, Delete File, or Update File header; added content must start with +");
			}
			return operations;
		}
		// src/client/models/patch-preview.ts
		/**
		* Running diff preview for `apply_patch` calls, derived from the complete
		* `input` argument with the same parser the executor uses.
		*
		* Mirrors the Host-side `presentPatchCall`: additions preview as whole-file
		* creates, updates merge every hunk's removed/added lines, and deletions have
		* no preview text. Invalid or incomplete syntax yields no preview.
		*/
		/**
		* Derive the diff hunks a complete patch string will apply.
		* @param patch - raw `apply_patch` input argument.
		* @returns the preview hunks, or null for invalid syntax or a deletion-only patch.
		*/
		function patchPreviewDiffs(patch) {
			let operations;
			try {
				operations = parsePatch(patch);
			} catch (error) {
				if (!(error instanceof PatchParseError)) throw error;
				return null;
			}
			const diffs = operations.flatMap((operation) => {
				const path = operation.path;
				switch (operation.kind) {
					case "add": return [{
						path,
						oldText: null,
						newText: operation.content
					}];
					case "delete": return [];
					case "update": return [{
						path,
						oldText: operation.hunks.flatMap((hunk) => hunk.oldLines).join("\n") || null,
						newText: operation.hunks.flatMap((hunk) => hunk.newLines).join("\n")
					}];
					default: return [];
				}
			});
			return diffs.length === 0 ? null : diffs;
		}
		/**
		* Derive the running preview for a dispatched `apply_patch` call. Only the
		* `start` phase (arguments complete, result not yet settled) is previewed;
		* preparation and settled blocks return null.
		* @param block - preparing, dispatched, or settled Tool block.
		* @returns the preview hunks, or null when unavailable.
		*/
		function runningPatchDiffs(block) {
			if ("kind" in block || block.phase !== "start") return null;
			if (!block.args.complete("input")) return null;
			const patch = block.args.text("input");
			if (patch === void 0) return null;
			return patchPreviewDiffs(patch);
		}
		// src/client/models/diff-card-model.ts
		/**
		* Narrow opaque result metadata's `diffs` to well-formed hunks.
		* @param diffs - the metadata field to validate.
		* @returns the validated hunks, or null when the payload is not usable.
		*/
		function narrowDiffs(diffs) {
			if (!Array.isArray(diffs) || diffs.length === 0) return null;
			const out = [];
			for (const hunk of diffs) {
				if (typeof hunk !== "object" || hunk === null) return null;
				const { path, oldText, newText } = hunk;
				if (typeof path !== "string") return null;
				if (oldText !== null && typeof oldText !== "string") return null;
				if (typeof newText !== "string") return null;
				out.push({
					path,
					oldText,
					newText
				});
			}
			return out;
		}
		function appliedDiffs(meta) {
			if (typeof meta !== "object" || meta === null || Array.isArray(meta)) return null;
			const diffs = meta.diffs;
			if (!Array.isArray(diffs)) return null;
			if (diffs.length === 0) return "empty";
			return narrowDiffs(diffs);
		}
		/**
		* Derive the diff card for one `apply_patch` call. A dispatched call shows the
		* patch it is about to apply when the complete `input` argument parses and
		* names an addition or update; a settled call shows only the applied diffs its
		* result metadata records (never the running preview).
		* @param block - running or settled Tool block.
		* @returns the diff-card props, or null when there is nothing to show.
		*/
		function diffCardModel(block) {
			if (block.parentCallId !== void 0) return null;
			if (!("kind" in block)) {
				const preview = runningPatchDiffs(block);
				return preview === null ? null : { card: { diffs: preview } };
			}
			if (block.isError) return null;
			const applied = appliedDiffs(block.meta);
			return applied === null || applied === "empty" ? null : { card: { diffs: applied } };
		}
		// node_modules/.pnpm/@deepseek-ai+dsh-util-workspace-path@0.3.0-rc.4_@deepseek-ai+cordis@4.2.1/node_modules/@deepseek-ai/dsh-util-workspace-path/lib/index.js
		/**
		* Browser-safe Workspace path and display helpers.
		* @module @deepseek-ai/dsh-util-workspace-path
		*/
		/** Whether a path uses a Windows drive or UNC prefix. */
		function isWindowsStylePath(value) {
			return /^[A-Za-z]:[/\\]/.test(value) || value.startsWith("\\\\");
		}
		/**
		* Whether a path is absolute in either spelling the Host accepts: POSIX (`/a/b`) or Windows drive or UNC.
		* @param path - the path to classify.
		* @returns `true` for an absolute path; `false` for a Workspace-relative one.
		*/
		function isAbsoluteWorkspacePath(path) {
			return path.startsWith("/") || isWindowsStylePath(path);
		}
		/**
		* Resolve a Workspace-relative path into the Host-facing spelling used by path operations.
		* @param cwd - Session Workspace root, when known.
		* @param path - Absolute or Workspace-relative path; leading `./` segments are dropped when joining.
		* @returns an absolute path when a Workspace root is available, otherwise the original path.
		*/
		function resolveWorkspacePath(cwd, path) {
			if (isAbsoluteWorkspacePath(path)) return path;
			if (cwd === void 0 || cwd === "") return path;
			const separator = isWindowsStylePath(cwd) && cwd.includes("\\") ? "\\" : "/";
			return `${cwd.replace(/[/\\]+$/, "")}${separator}${path.replace(/^(?:\.?[/\\])+/, "")}`;
		}
		/**
		* Abbreviate a POSIX home directory for display.
		* @param path - Absolute or already-short display path.
		* @param home - Host account home; absent skips abbreviation.
		* @returns `~` or `~/…` for the POSIX home and its descendants, otherwise `path`.
		*/
		function abbreviateHomePath(path, home) {
			if (home === void 0 || home === "") return path;
			if (isWindowsStylePath(path) || isWindowsStylePath(home)) return path;
			const root = home.replace(/\/+$/, "");
			if (root === "" || root === "/") return path;
			if (path.replace(/\/+$/, "") === root) return "~";
			if (path.startsWith(`${root}/`)) return `~${path.slice(root.length)}`;
			return path;
		}
		/**
		* Strip the workspace root from a workspace-rooted absolute path (display only).
		* @param text - the path to shorten.
		* @param cwd - session workspace root; absent or empty leaves the path unchanged.
		* @returns the path relative to the workspace root, or unchanged when it is not rooted there.
		*/
		function relativizeToCwd(text, cwd) {
			if (cwd === void 0 || cwd === "") return text;
			const root = cwd.replace(/[/\\]+$/, "");
			if (text.startsWith(`${root}/`) || text.startsWith(`${root}\\`)) return text.slice(root.length + 1);
			return text;
		}
		// src/client/models/recorded-path.ts
		/** Operation-time filesystem locations carried by settled tool results. */
		/**
		* Read one absolute location from opaque persisted result metadata.
		* @param meta - tool-owned result metadata from the Session log.
		* @param field - the file path or command working directory.
		* @returns the recorded path, or undefined for old or malformed metadata.
		*/
		function recordedAbsolutePath(meta, field) {
			if (meta === null || typeof meta !== "object" || Array.isArray(meta)) return void 0;
			const value = meta[field];
			return typeof value === "string" && isAbsoluteWorkspacePath(value) ? value : void 0;
		}
		// src/client/models/tool-call-model.ts
		/** Locale key per generic row variant. */
		const VARIANT_TITLE_KEYS = {
			search: "tool.title.search",
			read: "tool.title.read",
			bash: "tool.title.bash",
			write: "tool.title.write",
			edit: "tool.title.edit",
			code: "tool.title.code",
			others: "tool.title.generic"
		};
		const TOOL_VARIANTS = {
			bash: "bash",
			pwsh: "bash",
			read: "read",
			read_image: "read",
			web_fetch: "read",
			web_search: "search",
			grep: "search",
			glob: "search",
			write: "write",
			edit: "edit",
			apply_patch: "edit",
			run_code: "code",
			cua_run_code: "code",
			cordis_package_inspect: "read",
			cordis_runtime_inspect: "read",
			cordis_run: "others",
			cordis_stop: "others",
			cordis_undefine: "others"
		};
		const TOOL_TITLE_KEYS = {
			apply_patch: "tool.title.applyPatch",
			cordis_package_inspect: "tool.title.inspect",
			cordis_runtime_inspect: "tool.title.inspect",
			cordis_run: "tool.title.runCordis",
			cordis_stop: "tool.title.stopCordis",
			cordis_undefine: "tool.title.removeCordis",
			pwsh: "tool.title.pwsh",
			read_image: "tool.title.readImage",
			todo_write: "todo.rowTitle",
			ask_user_question: "ask.rowTitle",
			create_goal: "tool.title.createGoal",
			get_goal: "tool.title.getGoal",
			update_goal: "tool.title.updateGoal",
			schedule_create: "tool.title.createSchedule",
			schedule_list: "tool.title.listSchedules",
			schedule_view: "tool.title.viewSchedule",
			schedule_edit: "tool.title.editSchedule",
			schedule_delete: "tool.title.deleteSchedule",
			schedule_update: "tool.title.updateSchedule",
			cordis_inspect: "tool.title.inspect",
			cordis_inspect_list: "tool.title.inspectProviders",
			cordis_inspect_query: "tool.title.queryRuntime",
			cordis_inspect_self: "tool.title.inspectPlugins",
			workflow: "tool.title.workflow",
			ralph: "tool.title.ralph",
			session_event_read: "tool.title.readEvent",
			session_event_search: "tool.title.searchEvents",
			session_event_trace: "tool.title.traceEvent",
			session_search: "tool.title.searchSessions",
			session_trace: "tool.title.traceSession",
			list_subagent_models: "tool.title.listModels",
			subagent: "tool.title.subagent",
			subagent_fork: "tool.title.subagentFork",
			list_agents: "tool.title.listAgents",
			send_message: "tool.title.sendMessage",
			session_send_message: "tool.title.sendMessage",
			interrupt_agent: "tool.title.interruptAgent",
			job_list: "tool.title.listJobs",
			job_output: "tool.title.readJob",
			job_kill: "tool.title.killJob",
			terminal_open: "tool.title.openTerminal",
			terminal_read: "tool.title.readTerminal",
			terminal_list: "tool.title.listTerminals",
			terminal_signal: "tool.title.signalTerminal",
			terminal_close: "tool.title.closeTerminal",
			lsp: "tool.title.lsp",
			spawn_teammate: "tool.title.spawnTeammate",
			team_task_create: "tool.title.createTeamTask",
			team_task_get: "tool.title.getTeamTask",
			team_task_update: "tool.title.updateTeamTask",
			team_task_list: "tool.title.listTeamTasks",
			wait_agent: "tool.title.waitAgent"
		};
		/**
		* Classify a tool name into its row variant.
		* @param toolName - wire tool name.
		* @returns matching variant, others when unknown.
		*/
		function classifyTool(toolName) {
			return TOOL_VARIANTS[toolName] ?? "others";
		}
		/**
		* Select a tool-owned or generic title without reading arguments.
		* @param toolName - wire tool name.
		* @returns the localized title key.
		*/
		function toolTitleKey(toolName) {
			return TOOL_TITLE_KEYS[toolName] ?? VARIANT_TITLE_KEYS[classifyTool(toolName)];
		}
		/** Text between a moved file's source and destination. */
		const FILE_TARGET_MOVE = " → ";
		/**
		* Flatten a settled result's content blocks to display text: text blocks
		* verbatim, images through the supplied formatter, and other blocks
		* as pretty JSON. Empty failure content falls back to the structured error's
		* `name: code` line.
		* @param node - the settled result node.
		* @param formatImage - Optional formatter for unvalidated image attachments; omission or undefined preserves image JSON.
		* @returns the flattened result text (may be empty).
		*/
		function resultText(node, formatImage) {
			const parts = [];
			for (const block of node.content) if (block.type === "text") parts.push(block.text);
			else {
				const image = block.type === "image" ? formatImage?.(block.attachment) : void 0;
				parts.push(image ?? JSON.stringify(block, null, 2));
			}
			if (parts.length === 0 && node.error !== void 0) parts.push(`${node.error.name}: ${node.error.code}`);
			return parts.reduce((text, part, index) => text + (index === 0 || text.endsWith("\n") ? "" : "\n") + part, "");
		}
		function parseArgs(argsRaw) {
			try {
				return JSON.parse(argsRaw);
			} catch {
				return;
			}
		}
		function firstLine(text) {
			const nl = text.indexOf("\n");
			return nl === -1 ? text : text.slice(0, nl);
		}
		function pickString(args, keys) {
			for (const key of keys) {
				const v = args[key];
				if (typeof v === "string" && v !== "") return v;
			}
		}
		/** Summary key preference per variant (args-derived). */
		const SUMMARY_KEYS = {
			bash: ["description", "command"],
			read: [
				"path",
				"file_path",
				"url"
			],
			search: [
				"query",
				"pattern",
				"url"
			],
			write: ["path", "file_path"],
			edit: ["path", "file_path"],
			code: ["description"],
			others: []
		};
		function deriveSummary(variant, argsRaw) {
			const parsed = parseArgs(argsRaw);
			if (typeof parsed !== "object" || parsed === null) return firstLine(argsRaw);
			const args = parsed;
			if (variant === "search" && Array.isArray(args.queries)) {
				const queries = args.queries.filter((query) => typeof query === "string" && query !== "");
				if (queries.length > 0) return queries.map(firstLine).join(", ");
			}
			const picked = pickString(args, SUMMARY_KEYS[variant]);
			if (picked !== void 0) return firstLine(picked);
			for (const v of Object.values(args)) if (typeof v === "string" && v !== "") return firstLine(v);
			return firstLine(argsRaw);
		}
		/** Path keys only — never `url` (web_fetch lands on the read variant). */
		const FILE_PATH_KEYS = ["path", "file_path"];
		/** File-tool variants whose summary may be an openable workspace path. */
		const FILE_PATH_VARIANTS = /* @__PURE__ */ new Set([
			"read",
			"write",
			"edit"
		]);
		/**
		* Summary material read the same way at every stage from the argument view: a
		* complete `file_path` for file tools, otherwise the `description` text so far.
		* Empty when the view carries neither, so the caller falls back to the raw text.
		*/
		function argumentSummary(variant, args, cwd, home) {
			if (FILE_PATH_VARIANTS.has(variant)) {
				const path = args.complete("file_path") ? args.text("file_path") : void 0;
				const filePath = path !== void 0 && path !== "" && args.complete("file_path") ? firstLine(path) : void 0;
				return {
					summary: filePath === void 0 ? "" : abbreviateHomePath(relativizeToCwd(filePath, cwd), home),
					filePath
				};
			}
			const description = args.text("description");
			return {
				summary: description === void 0 ? "" : firstLine(description),
				filePath: void 0
			};
		}
		/**
		* Summary material for `apply_patch`: the files a complete `input` names, parsed
		* by the same `parsePatch` the executor uses. A move reads `source → destination`,
		* and only its destination is openable; a deletion is not. Only a lone added or
		* updated file without a move sets `filePath`. Incomplete or malformed patch text
		* yields an empty summary.
		*/
		function patchSummary(args, cwd, home) {
			const patch = args.complete("input") ? args.text("input") : void 0;
			let operations = [];
			if (patch !== void 0) try {
				operations = parsePatch(patch);
			} catch (error) {
				if (!(error instanceof PatchParseError)) throw error;
			}
			const display = (path) => abbreviateHomePath(relativizeToCwd(path, cwd), home);
			const targets = operations.map((operation) => {
				const moveTo = operation.kind === "update" ? operation.moveTo : void 0;
				return moveTo === void 0 ? {
					id: operation.lineNumber,
					label: display(operation.path),
					filePath: operation.kind === "delete" ? void 0 : operation.path
				} : {
					id: operation.lineNumber,
					from: display(operation.path),
					label: display(moveTo),
					filePath: moveTo
				};
			});
			const summary = targets.map((target) => target.from === void 0 ? target.label : `${target.from}${FILE_TARGET_MOVE}${target.label}`).join(", ");
			const only = operations.length === 1 ? operations[0] : void 0;
			return {
				summary,
				targets,
				filePath: only?.kind === "add" || only?.kind === "update" && only.moveTo === void 0 ? only.path : void 0
			};
		}
		function deriveFilePath(variant, argsRaw) {
			if (!FILE_PATH_VARIANTS.has(variant)) return void 0;
			const parsed = parseArgs(argsRaw);
			if (typeof parsed !== "object" || parsed === null) return void 0;
			const picked = pickString(parsed, FILE_PATH_KEYS);
			return picked === void 0 ? void 0 : firstLine(picked);
		}
		/**
		* Format one argument payload when its generic input body becomes visible.
		* @param variant - row presentation selected for the Tool name.
		* @param argsRaw - original argument JSON or incomplete raw text.
		* @returns display body, or null for empty input.
		*/
		function formatToolBody(variant, argsRaw) {
			if (argsRaw === "") return null;
			const parsed = parseArgs(argsRaw);
			if (parsed === void 0) return argsRaw;
			if (variant === "code" && typeof parsed === "object" && parsed !== null) {
				const code = parsed.code;
				if (typeof code === "string" && code !== "") return code;
			}
			return JSON.stringify(parsed, null, 2);
		}
		/**
		* Derive the full row model from a frozen call slice.
		* @param toolName - wire tool name (dispatch-supplied; survives windowless results).
		* @param block - preparing call, dispatched call, or result from the snapshot.
		* @param cwd - session workspace root; workspace-rooted path summaries display relative to it.
		* @param home - host account home; a leftover POSIX home path displays as `~`.
		* @param formatImage - Optional image formatter; omission preserves image JSON.
		* @returns the row model.
		*/
		function toolRowModel(toolName, block, cwd, home, formatImage) {
			const variant = classifyTool(toolName);
			const titleKey = toolTitleKey(toolName);
			const done = "kind" in block;
			const argsRaw = done ? block.call?.argsRaw ?? "" : block.phase === "start" ? block.argsRaw : null;
			const stopped = done && typeof block.meta === "object" && block.meta !== null && !Array.isArray(block.meta) && block.meta.stopped === true;
			const patch = toolName === "apply_patch" ? patchSummary(block.args, cwd, home) : void 0;
			const primary = patch ?? argumentSummary(variant, block.args, cwd, home);
			const argumentPath = primary.filePath ?? (argsRaw === null ? void 0 : deriveFilePath(variant, argsRaw));
			const recordedPath = done ? recordedAbsolutePath(block.meta, "path") : void 0;
			const usableArgumentPath = (path) => isAbsoluteWorkspacePath(path) || done && !block.isError && block.parentCallId === void 0;
			const canUseArgumentPath = argumentPath !== void 0 && usableArgumentPath(argumentPath);
			const fileTargets = patch !== void 0 && (patch.targets.length > 1 || patch.targets.some((target) => target.from !== void 0)) ? patch.targets.map((target) => target.filePath === void 0 || usableArgumentPath(target.filePath) ? target : {
				...target,
				filePath: void 0
			}) : void 0;
			const filePath = argumentPath === void 0 ? void 0 : recordedPath ?? (canUseArgumentPath ? argumentPath : void 0);
			const state = !done ? block.phase === "preparing" ? "preparing" : "running" : block.error?.code === "interrupted" ? "stopped" : block.isError || stopped ? "error" : "ok";
			const base = toolName === "apply_patch" || primary.summary !== "" || argsRaw === null ? primary.summary : argsRaw === "" ? block.callId : abbreviateHomePath(relativizeToCwd(deriveSummary(variant, argsRaw), cwd), home);
			const summary = [titleKey === "tool.title.generic" ? toolName : "", base].filter(Boolean).join(" · ");
			const output = done ? resultText(block, formatImage) || null : null;
			const errorSummary = state === "error" && output !== null ? firstLine(output) : null;
			return {
				variant,
				titleKey,
				summary,
				filePath,
				fileTargets,
				bodyRaw: argsRaw === "" ? null : argsRaw,
				output,
				errorSummary,
				state
			};
		}
		// src/client/models/primitive-labels.ts
		/**
		* Build localized diff-card chrome labels.
		* @param t - Conversation locale seat.
		* @returns Diff-card chrome labels.
		*/
		function diffBlockLabels(t) {
			return {
				codeLabel: t("codeBlock.title"),
				wrapLabel: t("codeBlock.wrap"),
				unwrapLabel: t("codeBlock.unwrap"),
				copy: t("copy"),
				copied: t("copied"),
				collapseAria: t("diff.collapseAria"),
				expandAria: (count) => t("diff.expandAria", { count }),
				collapse: t("collapse"),
				expand: (count) => t("diff.expandRest", { count })
			};
		}
		// \0dsh-css:/home/hive/projects/dsh-plugin_dev/dsh-apply-patch-diff/.agents/worktrees/dsh-0.3.0-rc4/src/client/tool-row.module.css.mjs
		const cssText = ".K9DBWq_root{flex-direction:column;display:flex}.K9DBWq_leading{flex-shrink:0}.K9DBWq_title{font-weight:400}.K9DBWq_sep{background:var(--dsw-alias-label-caption);border-radius:1px;flex:none;width:2px;height:2px;margin:0 8px}.K9DBWq_summary{text-overflow:ellipsis;white-space:nowrap;min-width:0;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(24px + var(--dsh-content-font-delta,0px));flex:auto;overflow:hidden}.K9DBWq_summarySuffix{white-space:nowrap;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(24px + var(--dsh-content-font-delta,0px));flex:none;margin-left:4px}.K9DBWq_diffStat{font-family:var(--ds-font-family-code);font-size:calc(var(--dsh-content-font-size-secondary,13px) - 2px);margin-left:10px;transform:translateY(.5px)}.K9DBWq_row[aria-expanded=true] .K9DBWq_diffAdded{color:var(--dsw-alias-state-success-primary)}@media (hover:hover){.K9DBWq_row:hover .K9DBWq_diffAdded{color:var(--dsw-alias-state-success-primary)}}.K9DBWq_row[aria-expanded=true] .K9DBWq_diffRemoved{color:var(--dsw-alias-state-error-primary)}@media (hover:hover){.K9DBWq_row:hover .K9DBWq_diffRemoved{color:var(--dsw-alias-state-error-primary)}}.K9DBWq_fileLink{text-overflow:ellipsis;white-space:nowrap;min-width:0;font:inherit;text-align:left;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(24px + var(--dsh-content-font-delta,0px));color:inherit;background:0 0;border:none;flex:0 auto;margin:0;padding:0;overflow:hidden}.K9DBWq_fileLinks{text-overflow:ellipsis;white-space:nowrap;min-width:0;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(24px + var(--dsh-content-font-delta,0px));flex:0 auto;overflow:hidden}.K9DBWq_fileTargetLink{font:inherit;color:inherit;background:0 0;border:none;margin:0;padding:0;display:inline}.K9DBWq_fileLink,.K9DBWq_fileTargetLink{text-underline-offset:3px;cursor:pointer;text-decoration:underline 1px dotted}@media (hover:hover){.K9DBWq_row:has(.K9DBWq_fileTargetLink:hover){color:var(--dsw-alias-label-tertiary)}.K9DBWq_row:not([aria-expanded=true]):has(.K9DBWq_fileTargetLink:hover) .K9DBWq_diffAdded,.K9DBWq_row:not([aria-expanded=true]):has(.K9DBWq_fileTargetLink:hover) .K9DBWq_diffRemoved{color:inherit}.K9DBWq_fileTargetLink:hover{color:var(--dsw-alias-label-secondary)}}.K9DBWq_errorSummary{color:var(--dsw-alias-state-error-primary)}.K9DBWq_stoppedSummary{color:var(--dsw-alias-state-warn-label)}.K9DBWq_bodyWrap{flex-direction:column;display:flex}.K9DBWq_ioCard{border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-markdown-code-block);font:var(--dsw-font-markdown-code-block-small);grid-template-columns:max-content minmax(0,1fr);column-gap:14px;margin:4px 0 4px 4px;display:grid}.K9DBWq_ioSection{grid-column:1/-1;grid-template-columns:subgrid;align-items:baseline;max-height:150px;padding:12px 16px;display:grid;overflow-y:auto}.K9DBWq_ioSection::-webkit-scrollbar-thumb{border-radius:var(--dsw-radius-sm);background-clip:padding-box;border:2px solid #0000}.K9DBWq_ioSection::-webkit-scrollbar-track{margin:6px 0}.K9DBWq_ioLabel{color:var(--dsw-alias-label-caption);align-self:start;position:sticky;top:0}.K9DBWq_ioDivider{background:var(--dsw-alias-border-l2);grid-column:1/-1;height:.5px}.K9DBWq_ioText{white-space:pre-wrap;word-break:break-word;min-width:0;color:var(--dsw-alias-label-secondary)}.K9DBWq_ioText[data-error]{color:var(--dsw-alias-state-error-primary)}.K9DBWq_diffBody{margin:4px 0 4px 4px}.K9DBWq_visuallyHidden{clip:rect(0 0 0 0);white-space:nowrap;width:1px;height:1px;position:absolute;overflow:hidden}";
		const cssTagId = "dsh-apply-patch-diff/tool-row.module.css";
		var tool_row_module_css_default = {
			"bodyWrap": "K9DBWq_bodyWrap",
			"diffAdded": "K9DBWq_diffAdded",
			"diffBody": "K9DBWq_diffBody",
			"diffRemoved": "K9DBWq_diffRemoved",
			"diffStat": "K9DBWq_diffStat",
			"errorSummary": "K9DBWq_errorSummary",
			"fileLink": "K9DBWq_fileLink",
			"fileLinks": "K9DBWq_fileLinks",
			"fileTargetLink": "K9DBWq_fileTargetLink",
			"ioCard": "K9DBWq_ioCard",
			"ioDivider": "K9DBWq_ioDivider",
			"ioLabel": "K9DBWq_ioLabel",
			"ioSection": "K9DBWq_ioSection",
			"ioText": "K9DBWq_ioText",
			"leading": "K9DBWq_leading",
			"root": "K9DBWq_root",
			"row": "K9DBWq_row",
			"sep": "K9DBWq_sep",
			"stoppedSummary": "K9DBWq_stoppedSummary",
			"summary": "K9DBWq_summary",
			"summarySuffix": "K9DBWq_summarySuffix",
			"title": "K9DBWq_title",
			"visuallyHidden": "K9DBWq_visuallyHidden"
		};
		// src/client/tool-row.tsx
		/**
		* Minimal port of the upstream `ui-tool` ToolRow for the `apply_patch` row.
		*
		* Only the branches an apply_patch (`variant: 'edit'`) row can reach are
		* kept: summary, per-file links, diff card, input/output card, error/stopped
		* states, and the Inspect pill. Markup, class names, and data attributes
		* follow the upstream component so the row looks and behaves the same.
		*/
		const VARIANT = "edit";
		/** One openable file inside a multi-file summary; activating it never toggles the row. */
		function FileTargetLink({ label, path, onOpenFile, contextMenuProps, onLinkKeyDown }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: tool_row_module_css_default.fileTargetLink,
				...contextMenuProps,
				onClick: (event) => {
					event.stopPropagation();
					onOpenFile(path);
				},
				onKeyDown: (event) => {
					onLinkKeyDown(event);
					contextMenuProps?.onKeyDown?.(event);
				},
				children: label
			});
		}
		/**
		* Name a row state for the visually hidden label beside color-only running and settlement cues.
		* @param state - row lifecycle state.
		* @param t - conversation-namespace translator.
		* @returns the localized state, or null for a successful call.
		*/
		function stateStatus(state, t) {
			switch (state) {
				case "preparing": return t("row.preparing");
				case "running": return t("row.running");
				case "error": return t("row.failed");
				case "stopped": return t("row.stopped");
				default: return null;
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
		const ToolRow = (0, react.memo)(function ToolRow({ t, toolName, icon, title, summary, bodyRaw, output, errorSummary, diff, state, filePath, onOpenFile, fileContextMenuProps, fileTargets, fileTargetContextMenuProps, inspect, useDisclosure }) {
			const { expanded, toggle: toggleExpand } = useDisclosure();
			const diffLabels = (0, react.useMemo)(() => diffBlockLabels(t), [t]);
			const diffBody = diff ?? null;
			const inputRaw = bodyRaw ?? null;
			const outputText = output ?? null;
			const card = diffBody;
			const expandable = state !== "preparing" && (card !== null || outputText !== null || inputRaw !== null && state !== "running");
			const open = expanded && expandable;
			const bodyText = (0, react.useMemo)(() => open && card === null && inputRaw !== null ? formatToolBody(VARIANT, inputRaw) : null, [
				card,
				inputRaw,
				open
			]);
			const status = stateStatus(state, t);
			const running = state === "running" || state === "preparing";
			const summaryText = (state === "error" ? errorSummary ?? summary : null) ?? summary;
			const diffStat = (0, react.useMemo)(() => diffBody === null ? null : (0, _deepseek_ai_dsh_client_ui_primitives_client.diffTotals)(diffBody.card.diffs), [diffBody]);
			const settledWithCue = state === "error" || state === "stopped";
			const totals = settledWithCue ? null : diffStat;
			const openFile = (0, react.useMemo)(() => filePath !== void 0 && onOpenFile !== void 0 && !settledWithCue ? (event) => {
				event.stopPropagation();
				onOpenFile(filePath);
			} : void 0, [
				filePath,
				onOpenFile,
				settledWithCue
			]);
			const openTarget = state === "ok" && fileTargets?.some((target) => target.filePath !== void 0) === true ? onOpenFile : void 0;
			const summaryLinkKeyDown = (0, react.useCallback)((event) => {
				if (event.key === "Enter" || event.key === " ") event.stopPropagation();
			}, []);
			const collapsedContent = (0, react.useMemo)(() => summaryText !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tool_row_module_css_default.sep,
					"data-shimmer-decoration": true,
					"aria-hidden": true
				}),
				fileTargets !== void 0 && openTarget !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tool_row_module_css_default.fileLinks,
					children: fileTargets.map((target, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react.Fragment, { children: [
						index > 0 && ", ",
						target.from !== void 0 && `${target.from} → `,
						target.filePath === void 0 ? target.label : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FileTargetLink, {
							label: target.label,
							path: target.filePath,
							onOpenFile: openTarget,
							contextMenuProps: fileTargetContextMenuProps?.(target.filePath),
							onLinkKeyDown: summaryLinkKeyDown
						})
					] }, target.id))
				}) : openFile !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: tool_row_module_css_default.fileLink,
					...fileContextMenuProps,
					onClick: openFile,
					onKeyDown: (event) => {
						summaryLinkKeyDown(event);
						fileContextMenuProps?.onKeyDown?.(event);
					},
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.TextShimmer, { children: summaryText })
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: [
						tool_row_module_css_default.summary,
						state === "error" ? tool_row_module_css_default.errorSummary : "",
						state === "stopped" ? tool_row_module_css_default.stoppedSummary : ""
					].filter(Boolean).join(" "),
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.TextShimmer, { children: summaryText })
				}),
				totals !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives_client.TextShimmer, {
					className: `${tool_row_module_css_default.summarySuffix} ${tool_row_module_css_default.diffStat}`,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: tool_row_module_css_default.diffAdded,
							children: `+${totals.added}`
						}),
						" ",
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: tool_row_module_css_default.diffRemoved,
							children: `-${totals.removed}`
						})
					]
				})
			] }), [
				summaryLinkKeyDown,
				fileContextMenuProps,
				openFile,
				fileTargets,
				openTarget,
				fileTargetContextMenuProps,
				state,
				totals,
				summaryText
			]);
			const expandedContent = (0, react.useMemo)(() => open ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: tool_row_module_css_default.bodyWrap,
				children: [diffBody !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.DiffBlock, {
					...diffBody.card,
					labels: diffLabels,
					maxLines: 9,
					className: tool_row_module_css_default.diffBody
				}), state === "error" && outputText !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: tool_row_module_css_default.ioCard,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: tool_row_module_css_default.ioSection,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: tool_row_module_css_default.ioLabel,
							children: t("row.output")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: tool_row_module_css_default.ioText,
							"data-error": true,
							children: outputText
						})]
					})
				})] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react_jsx_runtime.Fragment, { children: (bodyText !== null || outputText !== null) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: tool_row_module_css_default.ioCard,
					children: [
						bodyText !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: tool_row_module_css_default.ioSection,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: tool_row_module_css_default.ioLabel,
								children: t("row.input")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: tool_row_module_css_default.ioText,
								children: bodyText
							})]
						}),
						bodyText !== null && outputText !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: tool_row_module_css_default.ioDivider,
							"aria-hidden": true
						}),
						outputText !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: tool_row_module_css_default.ioSection,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: tool_row_module_css_default.ioLabel,
								children: t("row.output")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: tool_row_module_css_default.ioText,
								"data-error": state === "error" || void 0,
								children: outputText
							})]
						})
					]
				}) }), inspect !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.InspectButton, {
					label: t("row.inspect"),
					onClick: inspect
				})]
			}) : void 0, [
				open,
				diffBody,
				diffLabels,
				inspect,
				t,
				bodyText,
				outputText,
				state
			]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: tool_row_module_css_default.root,
				"data-inspect-scope": true,
				"data-variant": VARIANT,
				"data-tool": toolName,
				"data-state": state,
				children: [status !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: tool_row_module_css_default.visuallyHidden,
					children: status
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.DisclosureRow, {
					rowClassName: tool_row_module_css_default.row,
					leadingClassName: tool_row_module_css_default.leading,
					titleClassName: tool_row_module_css_default.title,
					icon,
					title,
					running,
					open,
					expandable,
					expandOnRowClick: true,
					keepContentWhenOpen: true,
					onToggle: toggleExpand,
					collapsedContent,
					children: expandedContent
				})]
			});
		});
		// src/client/apply-patch-row.tsx
		/**
		* The apply_patch tool row: the upstream FileMutationRow with a running diff
		* preview. Registered only for the `apply_patch` key of `tool.call.toolview`
		* at priority -1, which shadows the built-in FileMutationRow entry for that
		* key; `edit` and `write` remain on the upstream registration.
		*/
		const FILE_MUTATION_ICON = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconEditOutlineRegular, { size: 14 });
		/**
		* Shows the patch's files through preparation, approval, execution, and
		* settlement. A dispatched call with a valid, complete patch argument is
		* expandable to preview the diff it is about to apply; once settled, the
		* applied diffs from result metadata take over.
		*/
		function ApplyPatchRow({ toolName, block, cwd, home, openFile, useContextMenu, sessionId, resolveFilePath, inspect, useDisclosure, t }) {
			const { getTriggerProps } = useContextMenu();
			const model = toolRowModel(toolName, block, cwd, home);
			const path = model.filePath;
			const diff = diffCardModel(block);
			const fileTargetContextMenuProps = (0, react.useCallback)((target) => getTriggerProps(() => ({
				kind: "file",
				value: {
					sessionId,
					path: resolveFilePath(target)
				}
			})), [
				getTriggerProps,
				resolveFilePath,
				sessionId
			]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToolRow, {
				fileContextMenuProps: getTriggerProps(path === void 0 ? void 0 : () => ({
					kind: "file",
					value: {
						sessionId,
						path: resolveFilePath(path)
					}
				})),
				useDisclosure,
				t,
				toolName,
				icon: FILE_MUTATION_ICON,
				title: t(model.titleKey),
				summary: model.summary,
				output: model.output,
				errorSummary: model.errorSummary,
				diff,
				state: model.state,
				filePath: model.filePath,
				fileTargets: model.fileTargets,
				fileTargetContextMenuProps,
				onOpenFile: openFile,
				inspect,
				bodyRaw: model.bodyRaw
			});
		}
		// node_modules/.pnpm/@deepseek-ai+dsh-api-session-controller@0.3.0-rc.4_9a2f46852e9aa53b18335f094b01753c/node_modules/@deepseek-ai/dsh-api-session-controller/lib/types/client/sessions/directories.js
		/** A projected string value by key, from a values object whose keys the Client compilation does not declare. */
		function projectedString(values, key) {
			if (values === void 0) return void 0;
			const value = Reflect.get(values, key);
			return typeof value === "string" ? value : void 0;
		}
		/**
		* Select a Session's directory from a list snapshot, for `useSessions` selectors. File views, address
		* bases, and relative paths all use it; the header directory stays the original project.
		* @param state - the sessions list snapshot.
		* @param sessionId - the Session whose directory is selected.
		* @returns the projected `workingDirectory`, else the header directory, else undefined for an unknown row.
		*/
		function selectSessionDirectory(state, sessionId) {
			return projectedString(state.projectionsBySession[sessionId]?.values, "workingDirectory") ?? projectedString(state.byId[sessionId]?.projectionValues, "workingDirectory") ?? state.byId[sessionId]?.cwd;
		}
		/**
		* Read a Session's directory at gesture time: the connected Session's projection face first, then the list snapshot.
		* @param sessions - the sessions service.
		* @param sessionId - the Session whose directory is read.
		* @returns the directory, or undefined when unknown.
		*/
		function sessionDirectory(sessions, sessionId) {
			const live = sessions.binding(sessionId)?.session.projections.faceOf("workingDirectory").getSnapshot();
			return (typeof live === "string" ? live : void 0) ?? selectSessionDirectory(sessions.list.getSnapshot(), sessionId);
		}
		// src/client/file-menu.ts
		/**
		* Bind a toolview's path reader to its originating Session.
		* @param ctx - Client plugin context.
		* @returns Existing Slot registration's inject callback.
		*/
		function toolFileInject(ctx) {
			return (sessionId) => ({ resolveFilePath: (path) => resolveWorkspacePath(sessionDirectory(ctx.sessions, sessionId), path) });
		}
		// src/client/locale.ts
		/** Locale namespace this plugin's row borrows from the Conversation UI. */
		const CONVERSATION_NS = "conversation";
		// src/client/index.ts
		/** Required services: the slot registry and the live Session directory reader. */
		const inject = ["slots", "sessions"];
		/**
		* Client plugin body: register the apply_patch row at the lowest shadowing
		* priority for the keyed `tool.call.toolview` cell.
		* @param ctx - client root context.
		*/
		function apply(ctx) {
			ctx.effect(() => {
				if (typeof document === "undefined") return () => {};
				if (document.querySelector(`style[data-plugin-css="dsh-apply-patch-diff/tool-row.module.css"]`) !== null) return () => {};
				const tag = document.createElement("style");
				tag.dataset.plugin = "dsh-apply-patch-diff";
				tag.dataset.pluginCss = cssTagId;
				tag.textContent = cssText;
				document.head.appendChild(tag);
				return () => {
					tag.remove();
				};
			}, "dsh-apply-patch-diff: row styles");
			ctx.slots.inject("tool.call.toolview", () => ctx.slots.register({
				name: "tool.call.toolview",
				key: "apply_patch",
				locale: CONVERSATION_NS,
				priority: -1,
				inject: toolFileInject(ctx)
			}, ApplyPatchRow));
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map