import type { AgentType } from './agent.js';
import type { SemVerType } from './artifact.js';

export interface LockEntry {
	name: string;
	version: SemVerType;
	source: string;
	installedAt: string;
	scope: 'project' | 'global';
	agents: AgentType[];
	method: 'symlink' | 'copy';
}

export interface LockFile {
	artifacts: LockEntry[];
}
