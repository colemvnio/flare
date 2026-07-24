import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { confirm, isCancel, select } from '@clack/prompts';

const EDITORS: Array<{ cmd: string; label: string }> = [
	{ cmd: 'cursor',    label: 'Cursor' },
	{ cmd: 'windsurf',  label: 'Windsurf' },
	{ cmd: 'code',      label: 'VS Code' },
	{ cmd: 'zed',       label: 'Zed' },
	{ cmd: 'webstorm',  label: 'WebStorm' },
	{ cmd: 'idea',      label: 'IntelliJ IDEA' },
	{ cmd: 'pycharm',   label: 'PyCharm' },
	{ cmd: 'goland',    label: 'GoLand' },
];

// JetBrains Toolbox drops shell scripts here when "Generate shell scripts" is enabled.
const TOOLBOX_SCRIPTS = join(homedir(), 'Library', 'Application Support', 'JetBrains', 'Toolbox', 'scripts');

function resolveCmd(cmd: string): string | null {
	try {
		execSync(`which ${cmd}`, { stdio: 'pipe', cwd: homedir() });
		return cmd;
	} catch {}
	if (process.platform === 'darwin') {
		const toolboxCmd = join(TOOLBOX_SCRIPTS, cmd);
		if (existsSync(toolboxCmd)) return toolboxCmd;
	}
	return null;
}

function detectEditors(): Array<{ cmd: string; label: string }> {
	const found: Array<{ cmd: string; label: string }> = [];
	for (const ed of EDITORS) {
		const resolved = resolveCmd(ed.cmd);
		if (resolved) found.push({ cmd: resolved, label: ed.label });
	}
	return found;
}

export async function offerOpenInEditor(path: string, message = 'Open in your editor?'): Promise<void> {
	const editors = detectEditors();

	if (editors.length === 0) {
		if (process.platform === 'darwin') {
			const openNow = await confirm({ message: 'Open in Finder?' });
			if (!isCancel(openNow) && openNow) {
				execSync(`open "${path}"`, { cwd: homedir() });
			}
		}
		return;
	}

	const options = [
		...editors.map((ed) => ({ value: ed.cmd, label: `Open in ${ed.label}` })),
		{ value: 'skip', label: 'Skip' },
	];

	const pick = await select({ message, options });
	if (isCancel(pick) || pick === 'skip') return;

	execSync(`${pick} "${path}"`, { cwd: homedir() });
}
