import { readConfig, writeConfig } from '../config.js';

const SUPPORTED_KEYS = [
	'remote',
	'defaultScope',
	'defaultAgent',
	'githubToken',
	'workspace',
	'cache.ttl',
] as const;

type SupportedKey = (typeof SUPPORTED_KEYS)[number];

function isSupportedKey(key: string): key is SupportedKey {
	return (SUPPORTED_KEYS as readonly string[]).includes(key);
}

function resolveValue(
	cfg: ReturnType<typeof readConfig>,
	key: SupportedKey,
): string {
	switch (key) {
		case 'remote':
			return cfg.remote;
		case 'defaultScope':
			return cfg.defaultScope;
		case 'defaultAgent':
			return cfg.defaultAgent ?? 'null';
		case 'githubToken':
			return cfg.githubToken ? '****' : 'null';
		case 'workspace':
			return cfg.workspace ?? 'null';
		case 'cache.ttl':
			return String(cfg.cache.ttl);
	}
}

export function configList(): void {
	const cfg = readConfig();
	for (const key of SUPPORTED_KEYS) {
		console.log(`${key} = ${resolveValue(cfg, key)}`);
	}
}

export function configGet(key: string): void {
	if (!isSupportedKey(key)) {
		console.error(`Unknown config key: ${key}`);
		process.exit(1);
	}
	console.log(resolveValue(readConfig(), key));
}

export function configSet(key: string, value: string): void {
	if (!isSupportedKey(key)) {
		console.error(`Unknown config key: ${key}`);
		process.exit(1);
	}
	const cfg = readConfig();
	if (key === 'remote') {
		cfg.remote = value;
	} else if (key === 'defaultScope') {
		if (value !== 'project' && value !== 'global') {
			console.error('defaultScope must be "project" or "global"');
			process.exit(1);
		}
		cfg.defaultScope = value;
	} else if (key === 'defaultAgent') {
		cfg.defaultAgent = value === 'null' ? null : value;
	} else if (key === 'githubToken') {
		cfg.githubToken = value;
	} else if (key === 'workspace') {
		cfg.workspace = value;
	} else if (key === 'cache.ttl') {
		const parsed = Number(value);
		if (Number.isNaN(parsed)) {
			console.error('cache.ttl must be a number');
			process.exit(1);
		}
		cfg.cache.ttl = parsed;
	}
	writeConfig(cfg);
	console.log(`Set ${key} = ${key === 'githubToken' ? '****' : value}`);
}
