import { copyToClipboard, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Marked } from "@earendil-works/pi-tui";

const markdown = new Marked();
const shells = new Set(["bash", "sh", "fish", "zsh"]);
const unsafeScriptText = /(?![\t\n])\p{Cc}|\p{Bidi_Control}/u;
const copy = "Copy to clipboard";
const stage = "Stage in Pi";
const split = "Run in a new Rex split";

type Block = { code: string; language: string; closed: boolean };

function getBlocks(text: string): Block[] {
	const blocks: Block[] = [];
	markdown.walkTokens(markdown.lexer(text), (token) => {
		if (token.type !== "code" || !token.text.trim()) return;
		const [opening, ...lines] = token.raw.trimEnd().split("\n");
		const fence = /^ {0,3}(`{3,}|~{3,})/.exec(opening)?.[1];
		if (!fence) return;
		const closing = /^ {0,3}(`{3,}|~{3,})[\t ]*$/.exec(lines.at(-1) ?? "")?.[1];
		blocks.push({
			code: token.text,
			language: (token.lang ?? "").trim().split(/\s+/, 1)[0].toLowerCase(),
			closed: closing !== undefined && closing[0] === fence[0] && closing.length >= fence.length,
		});
	});
	return blocks;
}

function label(text: string, limit: number): string {
	return text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").trim().slice(0, limit);
}

function stageCommand(shell: string, script: string): string {
	// Put quotes and backslashes outside single quotes so fish and POSIX shells agree.
	const quoted = `'${script.replace(/[\\']/g, (char) => char === "'" ? `'"'"'` : "'\\\\'")}'`;
	return `!${shell} -c ${quoted}`;
}

export default function (pi: ExtensionAPI): void {
	pi.registerCommand("blocks", {
		description: "Copy or run a code block from the latest assistant reply",
		handler: async (_args, ctx) => {
			if (ctx.mode !== "tui") return;
			const latest = ctx.sessionManager.getBranch().findLast((entry) =>
				entry.type === "message" && entry.message.role === "assistant" &&
				entry.message.content.some((part) => part.type === "text" && part.text.trim()),
			);
			const blocks = latest?.type === "message" && latest.message.role === "assistant"
				? latest.message.content.flatMap((part) => part.type === "text" ? getBlocks(part.text) : [])
				: [];
			if (!blocks.length) {
				ctx.ui.notify("No fenced code blocks in the latest assistant reply.", "info");
				return;
			}

			const labels = blocks.map(({ code, language }, i) => {
				const firstLine = code.trimStart().split("\n", 1)[0];
				return `${i + 1}. ${label(language, 20) || "text"} | ${label(firstLine, 72)}`;
			});
			const selected = blocks.length === 1 ? labels[0] : await ctx.ui.select("Code blocks", labels);
			if (selected === undefined) return;
			const index = labels.indexOf(selected);
			const block = blocks[index];
			if (!block) return;

			const anchor = process.env.REX_BLOCK;
			const runnable = block.closed && shells.has(block.language) && !unsafeScriptText.test(block.code);
			const actions = [copy];
			if (runnable) actions.push(stage);
			if (runnable && anchor) actions.push(split);
			const action = await ctx.ui.select(labels[index], actions);
			try {
				if (action === copy) {
					await copyToClipboard(block.code);
					ctx.ui.notify("Copied code block to clipboard.", "info");
				} else if (action === stage && runnable) {
					ctx.ui.setEditorText(stageCommand(block.language, block.code));
					ctx.ui.notify("Review the command, then press Enter to run it in Pi.", "info");
				} else if (action === split && runnable && anchor) {
					const script = await ctx.ui.editor(`Review ${block.language} script for a new Rex split`, block.code);
					if (!script?.trim()) return;
					if (unsafeScriptText.test(script)) throw new Error("Script contains unsupported control characters.");
					const run = "Run script";
					if (await ctx.ui.select("Run the reviewed script in a new Rex split?", ["Cancel", run], { blockedKind: "permission" }) !== run) return;
					const result = await pi.exec("rex", [
						"split", "-b", anchor, "-c", ctx.cwd, "--split=right", "--keep-open",
						"--shell=none", "--", block.language, "-c", script,
					]);
					if (result.code !== 0) throw new Error(result.stderr.trim() || `rex split exited with status ${result.code}`);
				}
			} catch (error) {
				ctx.ui.notify(error instanceof Error ? error.message : String(error), "error");
			}
		},
	});
}
