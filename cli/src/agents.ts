import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { AgentConfig, AgentType } from '@flare/types';

const home = homedir();
const claudeHome =
	process.env.CLAUDE_CONFIG_DIR?.trim() || join(home, '.claude');
const codexHome = process.env.CODEX_HOME?.trim() || join(home, '.codex');
const xdgConfig = process.env.XDG_CONFIG_HOME?.trim() || join(home, '.config');

export const AGENTS: AgentConfig[] = [
	{
		name: 'claude-code',
		displayName: 'Claude Code',
		directories: { skill: '.claude/skills' },
		globalDirectories: { skill: join(claudeHome, 'skills') },
	},
	{
		name: 'codex',
		displayName: 'Codex',
		directories: { skill: '.agents/skills' },
		globalDirectories: { skill: join(home, '.agents', 'skills') },
	},
	{
		name: 'opencode',
		displayName: 'OpenCode',
		directories: { skill: '.opencode/skills' },
		globalDirectories: { skill: join(xdgConfig, 'opencode', 'skills') },
	},
	{
		name: 'gemini-cli',
		displayName: 'Gemini CLI',
		directories: { skill: '.gemini/skills' },
		globalDirectories: { skill: join(home, '.gemini', 'skills') },
	},
	{
		name: 'github-copilot',
		displayName: 'GitHub Copilot',
		directories: { skill: '.github/skills' },
		globalDirectories: { skill: join(home, '.copilot', 'skills') },
	},
	{
		name: 'windsurf',
		displayName: 'Windsurf',
		directories: { skill: '.windsurf/skills' },
		globalDirectories: { skill: join(home, '.codeium', 'windsurf', 'skills') },
	},
];

const DETECT_DIRS: Record<AgentType, string> = {
	'claude-code': claudeHome,
	codex: codexHome,
	opencode: join(xdgConfig, 'opencode'),
	'gemini-cli': join(home, '.gemini'),
	'github-copilot': join(home, '.copilot'),
	windsurf: join(home, '.codeium', 'windsurf'),
};

export function detectAgents(): AgentConfig[] {
	return AGENTS.filter(({ name }) => existsSync(DETECT_DIRS[name]));
}
