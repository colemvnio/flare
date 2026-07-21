import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { FlareConfig } from '@flare/types';
import { CATALOG_DEFAULT_REMOTE } from './constants.js';

const CONFIG_DIR = join(homedir(), '.flare');
const CONFIG_PATH = join(CONFIG_DIR, 'config.json');

const DEFAULT_CONFIG: FlareConfig = {
	remote: CATALOG_DEFAULT_REMOTE,
	defaultScope: 'project',
	defaultAgent: null,
	cache: { ttl: 300 },
};

export function readConfig(): FlareConfig {
	if (!existsSync(CONFIG_PATH)) {
		return { ...DEFAULT_CONFIG };
	}
	try {
		return JSON.parse(readFileSync(CONFIG_PATH, 'utf-8')) as FlareConfig;
	} catch {
		return { ...DEFAULT_CONFIG };
	}
}

export function writeConfig(config: FlareConfig): void {
	mkdirSync(CONFIG_DIR, { recursive: true });
	writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}
