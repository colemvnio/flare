import type { ArtifactType } from './artifact.js';

export type AgentType =
	| 'claude-code'
	| 'codex'
	| 'hermes'
	| 'opencode'
	| 'github-copilot'
	| 'pi'
	| 'windsurf';

export interface AgentConfig {
	name: AgentType;
	displayName: string;
	directories: Partial<Record<ArtifactType, string>>;
	globalDirectories: Partial<Record<ArtifactType, string | undefined>>;
}
