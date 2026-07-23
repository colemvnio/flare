import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { FlareConfig } from '@flare/types';

const CONFIG_PATH = join(homedir(), '.flare', 'config.json');

const DEFAULT_CONFIG: FlareConfig = {
	remote: 'https://github.com/colemvnio/flare',
	defaultScope: 'project',
	defaultAgent: null,
	cache: { ttl: 300 },
};

export function readConfig(): FlareConfig {
	if (!existsSync(CONFIG_PATH)) return { ...DEFAULT_CONFIG };
	try {
		return JSON.parse(readFileSync(CONFIG_PATH, 'utf-8')) as FlareConfig;
	} catch {
		return { ...DEFAULT_CONFIG };
	}
}
