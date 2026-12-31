import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const SERVER_NAME = "willie-pr";
const PREVIEW_HOST = /^willie-git-[a-z0-9-]+-water-willie\.vercel\.app$/;

type PullRequest = {
	number: number;
	state: string;
	comments: { author: { login: string }; body: string }[];
};

type VercelProject = { name: string; previewUrl?: string };

// Vercel's PR comment carries the branch alias. GitHub deployments only give a per-commit URL,
// which would need a new OAuth sign-in after every push.
export function findPreviewHost(comments: PullRequest["comments"]): string | undefined {
	const payload = comments
		.filter(({ author }) => author.login === "vercel")
		.map(({ body }) => body.match(/^\[vc\]: #[^:\s]+:([A-Za-z0-9+/=_-]+)/)?.[1])
		.find((value) => value !== undefined);
	if (!payload) return undefined;

	const { projects } = JSON.parse(Buffer.from(payload, "base64").toString("utf8")) as { projects: VercelProject[] };
	const host = projects.find(({ name }) => name === "willie")?.previewUrl;
	return host && PREVIEW_HOST.test(host) ? host : undefined;
}

export default function (pi: ExtensionAPI): void {
	pi.registerCommand("pr-mcp", {
		description: "Connect the ops MCP server of this worktree's PR preview, for this session only",
		handler: async (_args, ctx) => {
			const result = await pi.exec("gh", ["pr", "view", "--json", "number,state,comments"], {
				cwd: ctx.cwd,
				timeout: 15_000,
			});
			if (result.code !== 0) {
				ctx.ui.notify(result.stderr.trim() || "gh pr view failed", "error");
				return;
			}

			const { number, state, comments } = JSON.parse(result.stdout) as PullRequest;
			if (state !== "OPEN") {
				ctx.ui.notify(`PR #${number} is ${state.toLowerCase()}, not open`, "error");
				return;
			}

			const host = findPreviewHost(comments);
			if (!host) {
				ctx.ui.notify(`No willie preview URL in the Vercel comment of PR #${number}`, "error");
				return;
			}

			const url = `https://${host}/api/mcp/ops`;
			pi.registerMcpServer(SERVER_NAME, {
				url,
				description: `Willie ops server of the PR #${number} preview`,
			});
			ctx.ui.notify(`${SERVER_NAME}: PR #${number}, ${url}\nIf it needs sign-in: /mcp login ${SERVER_NAME}`, "info");
		},
	});
}
