import type { ArtifactType } from './artifact.js';

export type AgentType =
	| 'claude-code'
	| 'codex'
	| 'opencode'
	| 'gemini-cli'
	| 'github-copilot'
	| 'windsurf';

export interface AgentConfig {
	name: AgentType;
	displayName: string;
	directories: Partial<Record<ArtifactType, string>>;
	globalDirectories: Partial<Record<ArtifactType, string | undefined>>;
}
