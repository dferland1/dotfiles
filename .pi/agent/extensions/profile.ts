import { basename, join, resolve } from "node:path";
import { homedir } from "node:os";
import { getAgentDir, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

const DEFAULT_AGENT_DIR = join(homedir(), ".pi", "agent");

export default function (pi: ExtensionAPI): void {
	const agentDir = resolve(getAgentDir());
	const value = agentDir === DEFAULT_AGENT_DIR ? null : basename(agentDir);

	pi.on("session_start", (_event, ctx) => {
		if (ctx.mode !== "tui") return;
		pi.events.emit("pi-footer:update-widget", { widgetId: "profile", value });
	});
}
