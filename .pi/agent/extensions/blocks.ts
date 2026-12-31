import { randomUUID } from "node:crypto";
import {
	AssistantMessageComponent,
	copyToClipboard,
	type ExtensionAPI,
	type ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import {
	Container, Markdown, TuiAltScreen, truncateToWidth, visibleWidth, wrapTextWithAnsi,
	type Component, type Token,
} from "@earendil-works/pi-tui";

// The trailing spaces separate the buttons and widen the click target.
const buttons = { copy: "Copy   ", pi: "Send   ", rex: "Run   " } as const;
type Action = keyof typeof buttons;
type Block = { code: string; language: string; runnable: boolean };
type Runtime = { pi: ExtensionAPI; ctx: ExtensionContext; anchor?: string; running: boolean };
type Patch = { runtime?: Runtime };
type CodeMarkdown = Component & {
	theme?: { codeBlockIndent?: string };
	renderToken(token: Token, width: number, ...rest: unknown[]): string[];
};
type AssistantView = {
	isStreaming?: boolean;
	markdownSlots?: { kind: string; markdown: Markdown }[];
};

const codePadding = "  ";
const dim = "\x1b[2m";
const dimEnd = "\x1b[22m";
const minWidth = 12;
const shells = new Set(["bash", "sh", "fish", "zsh"]);
const unsafeScriptText = /(?![\t\n])\p{Cc}|\p{Bidi_Control}/u;

function readBlock(token: Token): Block | undefined {
	if (token.type !== "code" || !token.text.trim()) return;
	const [opening, ...lines] = token.raw.trimEnd().split("\n");
	const fence = /^ {0,3}(`{3,}|~{3,})/.exec(opening)?.[1];
	if (!fence) return;
	const closing = /^ {0,3}(`{3,}|~{3,})[\t ]*$/.exec(lines.at(-1) ?? "")?.[1];
	if (!closing || closing[0] !== fence[0] || closing.length < fence.length) return;
	const language = (token.lang ?? "").trim().split(/\s+/, 1)[0].toLowerCase();
	return {
		code: token.text,
		language,
		runnable: shells.has(language) && !unsafeScriptText.test(token.text),
	};
}

function stageCommand(shell: string, script: string): string {
	// Put quotes and backslashes outside single quotes so fish and POSIX shells agree.
	const quoted = `'${script.replace(/[\\']/g, (char) => char === "'" ? `'"'"'` : "'\\\\'")}'`;
	return `!${shell} -c ${quoted}`;
}

async function activate(state: Patch, runtime: Runtime, action: Action, block: Block): Promise<void> {
	const { pi, ctx, anchor } = runtime;
	if (runtime.running) return;
	runtime.running = true;
	try {
		if (action === "copy") {
			await copyToClipboard(block.code);
			ctx.ui.notify("Copied code block to clipboard.", "info");
			return;
		}
		if (!block.runnable) return;
		if (!ctx.isIdle()) {
			ctx.ui.notify("Wait for Pi to finish before running a code block.", "warning");
			return;
		}
		if (action === "pi") {
			if (ctx.ui.getEditorText()) {
				ctx.ui.notify("Clear or submit your draft before staging a code block.", "warning");
				return;
			}
			ctx.ui.setEditorText(stageCommand(block.language, block.code));
			ctx.ui.notify("Review the command, then press Enter to run it in Pi.", "info");
		} else if (anchor) {
			const script = await ctx.ui.editor(`Run this ${block.language} script in a new Rex split?`, block.code);
			if (!script?.trim() || state.runtime !== runtime) return;
			if (unsafeScriptText.test(script)) throw new Error("Script contains unsupported control characters.");
			const result = await pi.exec("rex", [
				"split", "-b", anchor, "-c", ctx.cwd, "--split=right", "--keep-open",
				"--shell=none", "--", block.language, "-c", script,
			]);
			if (result.code !== 0) throw new Error(result.stderr.trim() || `rex split exited with status ${result.code}`);
		}
	} catch (error) {
		ctx.ui.notify(error instanceof Error ? error.message : String(error), "error");
	} finally {
		runtime.running = false;
	}
}

function installButtons(markdown: CodeMarkdown, state: Patch): void {
	const { renderToken, render, handleMouse } = markdown;
	if (typeof renderToken !== "function") return;
	const blocks: Block[] = [];
	const ids = new Map<string, number>();
	const prefix = `\x1b_pi-block-${randomUUID()}:`;
	// The marker follows native wrapping and indentation. Remove it before output and use its final cell as the hit target.
	const marker = new RegExp(`${prefix}(\\d+):(copy|pi|rex)\x07`, "g");
	type Hit = { start: number; end: number; action: Action; block: Block };
	let hits = new Map<number, Hit[]>();
	let lastLines: readonly string[] | undefined;
	let cleanLines: readonly string[] | undefined;

	markdown.renderToken = function (token, width, ...rest) {
		const lines = renderToken.call(this, token, width, ...rest);
		if (!state.runtime || width < minWidth) return lines;
		const block = readBlock(token);
		if (!block || lines.length < 2) return lines;
		let id = ids.get(token.raw);
		if (id === undefined) {
			id = blocks.length;
			blocks.push(block);
			ids.set(token.raw, id);
		}
		const theme = state.runtime.ctx.ui.theme;
		const language = /^[a-z0-9_+.#-]+$/.test(block.language) ? block.language : "code";
		const header = theme.fg("muted", truncateToWidth(language, width));
		const toolbar = [""];
		const actions: Action[] = ["copy"];
		if (block.runnable) {
			actions.push("pi");
			if (state.runtime.anchor) actions.push("rex");
		}
		for (const action of actions) {
			const label = buttons[action];
			const button = `${prefix}${id}:${action}\x07${theme.fg("muted", label)}`;
			const row = toolbar.at(-1) ?? "";
			if (visibleWidth(row) + label.length <= width) toolbar[toolbar.length - 1] += button;
			else toolbar.push(button);
		}
		const end = lines.length - (lines.at(-1) === "" ? 2 : 1);
		const indent = this.theme?.codeBlockIndent ?? "  ";
		const code = lines.slice(1, end).map((line) => line.startsWith(indent) ? line.slice(indent.length) : line);
		const source = block.code.split("\n");
		// Pi paints languages it cannot highlight, such as fish, in one flat color that clashes with the shading.
		const flat = code.length === source.length && code.every((line, i) => line === theme.fg("mdCodeBlock", source[i]));
		const body = (flat ? source.map((line) => theme.fg("text", line)) : code).flatMap((line) =>
			wrapTextWithAnsi(line, width - 2 * codePadding.length)
				.map((row) => `${codePadding}${dim}${row}${dimEnd}`),
		);
		const shaded = ["", ...body, ""].map((line) =>
			theme.bg("userMessageBg", line + " ".repeat(Math.max(0, width - visibleWidth(line)))),
		);
		return [header, ...shaded, ...toolbar, ...lines.slice(end + 1)];
	};

	markdown.render = function (width) {
		const lines = render.call(this, width);
		if (lines === lastLines && cleanLines) return cleanLines;
		lastLines = lines;
		hits = new Map();
		cleanLines = lines.map((line, row) => line.replace(marker, (_match, id, key, offset: number) => {
			const action = key as Action;
			const block = blocks[Number(id)];
			if (!block) return "";
			const start = visibleWidth(line.slice(0, offset));
			const hit = { start, end: start + buttons[action].length, action, block };
			const rowHits = hits.get(row);
			if (rowHits) rowHits.push(hit);
			else hits.set(row, [hit]);
			return "";
		}));
		return cleanLines;
	};

	markdown.handleMouse = function (event) {
		const runtime = state.runtime;
		if (runtime && event.type === "click" && event.button === "left" && !event.shift && !event.alt && !event.ctrl) {
			const hit = hits.get(event.y)?.find(({ start, end }) => event.x >= start && event.x < end);
			if (hit) {
				void activate(state, runtime, hit.action, hit.block);
				return { handled: true };
			}
		}
		return handleMouse?.call(this, event);
	};
}

function installPatch(state: Patch): () => void {
	const prototype = AssistantMessageComponent.prototype;
	const enhanced = new WeakSet<Markdown>();
	const update = prototype.updateContent;
	// Pi exposes no per-block decoration hook. Limit the patch to finished assistant text slots.
	const patched: typeof update = function (this: AssistantMessageComponent, message, streaming) {
		update.call(this, message, streaming);
		const view = this as unknown as AssistantView;
		if (!state.runtime || view.isStreaming) return;
		for (const { kind, markdown } of view.markdownSlots ?? []) {
			if (kind !== "text" || enhanced.has(markdown)) continue;
			installButtons(markdown as unknown as CodeMarkdown, state);
			enhanced.add(markdown);
			markdown.invalidate();
		}
	};
	prototype.updateContent = patched;
	return () => {
		if (prototype.updateContent === patched) prototype.updateContent = update;
	};
}

export default function (pi: ExtensionAPI): void {
	const state: Patch = {};
	let uninstall: (() => void) | undefined;
	pi.on("session_start", async (_event, ctx) => {
		if (ctx.mode !== "tui") return;
		await ctx.ui.custom<void>((tui, _theme, _keys, done) => {
			if (tui instanceof TuiAltScreen) {
				uninstall ??= installPatch(state);
				state.runtime = { pi, ctx, anchor: process.env.REX_BLOCK, running: false };
				tui.invalidate();
				tui.requestRender();
			}
			done();
			return new Container();
		}, { overlay: true });
	});
	pi.on("session_shutdown", () => {
		state.runtime = undefined;
		uninstall?.();
		uninstall = undefined;
	});
}
