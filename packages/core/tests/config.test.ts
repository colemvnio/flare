import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { FlareConfig } from '@flare/types';
import { readConfig, writeConfig } from '../src/config.js';
import { CATALOG_DEFAULT_REMOTE } from '../src/constants.js';

vi.mock('node:os', () => ({ homedir: () => '/mock/home' }));
vi.mock('node:fs', () => ({
	existsSync: vi.fn<() => boolean>(),
	readFileSync: vi.fn<() => string>(),
	writeFileSync: vi.fn<() => void>(),
	mkdirSync: vi.fn<() => void>(),
}));

const mockExistsSync = vi.mocked(existsSync);
const mockReadFileSync = vi.mocked(readFileSync);
const mockWriteFileSync = vi.mocked(writeFileSync);
const mockMkdirSync = vi.mocked(mkdirSync);

const CONFIG_PATH = '/mock/home/.flare/config.json';

const DEFAULT_CONFIG: FlareConfig = {
	remote: CATALOG_DEFAULT_REMOTE,
	defaultScope: 'project',
	defaultAgent: null,
	cache: { ttl: 300 },
};

describe('readConfig', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('Given no config file exists', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(false);
		});

		describe('When readConfig is called', () => {
			it('Then returns the default config', () => {
				expect(readConfig()).toEqual(DEFAULT_CONFIG);
			});
		});
	});

	describe('Given a valid config file exists', () => {
		const saved: FlareConfig = {
			remote: 'https://github.com/myorg/catalog',
			defaultScope: 'global',
			defaultAgent: 'claude-code',
			cache: { ttl: 600 },
		};

		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue(JSON.stringify(saved));
		});

		describe('When readConfig is called', () => {
			it('Then returns the parsed config', () => {
				expect(readConfig()).toEqual(saved);
			});
		});
	});

	describe('Given the config file contains invalid JSON', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue('{ not valid json');
		});

		describe('When readConfig is called', () => {
			it('Then falls back to the default config', () => {
				expect(readConfig()).toEqual(DEFAULT_CONFIG);
			});
		});
	});
});

describe('writeConfig', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('Given a valid config object', () => {
		describe('When writeConfig is called', () => {
			it('Then creates the config directory', () => {
				writeConfig(DEFAULT_CONFIG);
				expect(mockMkdirSync).toHaveBeenCalledWith('/mock/home/.flare', {
					recursive: true,
				});
			});

			it('Then writes formatted JSON to the config path', () => {
				writeConfig(DEFAULT_CONFIG);
				expect(mockWriteFileSync).toHaveBeenCalledWith(
					CONFIG_PATH,
					JSON.stringify(DEFAULT_CONFIG, null, 2),
					'utf-8',
				);
			});
		});
	});
});
