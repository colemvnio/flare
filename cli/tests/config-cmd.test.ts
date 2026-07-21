import type { FlareConfig } from '@flare/types';
import { readConfig, writeConfig } from '../src/config.js';
import { configGet, configList, configSet } from '../src/commands/config.js';

vi.mock('node:os', () => ({ homedir: () => '/mock/home' }));
vi.mock('../src/config.js', () => ({
	readConfig: vi.fn(),
	writeConfig: vi.fn(),
}));

const mockReadConfig = vi.mocked(readConfig);
const mockWriteConfig = vi.mocked(writeConfig);

const baseConfig: FlareConfig = {
	remote: 'https://github.com/flare-community/catalog',
	defaultScope: 'project',
	defaultAgent: null,
	cache: { ttl: 300 },
};

describe('configList', () => {
	let logSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.clearAllMocks();
		logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
	});

	afterEach(() => {
		logSpy.mockRestore();
	});

	describe('Given a full config including a github token', () => {
		beforeEach(() => {
			mockReadConfig.mockReturnValue({
				...baseConfig,
				githubToken: 'ghp_secret123',
				workspace: '/home/user/workspace',
			});
		});

		describe('When configList is called', () => {
			it('Then prints remote', () => {
				configList();
				expect(logSpy).toHaveBeenCalledWith(`remote = ${baseConfig.remote}`);
			});

			it('Then prints defaultScope', () => {
				configList();
				expect(logSpy).toHaveBeenCalledWith('defaultScope = project');
			});

			it('Then prints defaultAgent as null', () => {
				configList();
				expect(logSpy).toHaveBeenCalledWith('defaultAgent = null');
			});

			it('Then masks githubToken', () => {
				configList();
				expect(logSpy).toHaveBeenCalledWith('githubToken = ****');
			});

			it('Then prints workspace', () => {
				configList();
				expect(logSpy).toHaveBeenCalledWith('workspace = /home/user/workspace');
			});

			it('Then prints cache.ttl', () => {
				configList();
				expect(logSpy).toHaveBeenCalledWith('cache.ttl = 300');
			});
		});
	});
});

describe('configGet', () => {
	let logSpy: ReturnType<typeof vi.spyOn>;
	let errorSpy: ReturnType<typeof vi.spyOn>;
	let exitSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.clearAllMocks();
		logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
		errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		exitSpy = vi.spyOn(process, 'exit').mockImplementation(
			(() => { throw new Error('exit'); }) as () => never,
		);
		mockReadConfig.mockReturnValue({
			...baseConfig,
			githubToken: 'ghp_secret123',
		});
	});

	afterEach(() => {
		logSpy.mockRestore();
		errorSpy.mockRestore();
		exitSpy.mockRestore();
	});

	describe('Given the key is "remote"', () => {
		describe('When configGet is called', () => {
			it('Then prints the remote URL', () => {
				configGet('remote');
				expect(logSpy).toHaveBeenCalledWith(baseConfig.remote);
			});
		});
	});

	describe('Given the key is "githubToken"', () => {
		describe('When configGet is called', () => {
			it('Then prints ****', () => {
				configGet('githubToken');
				expect(logSpy).toHaveBeenCalledWith('****');
			});
		});
	});

	describe('Given the key is "cache.ttl"', () => {
		describe('When configGet is called', () => {
			it('Then prints the ttl number', () => {
				configGet('cache.ttl');
				expect(logSpy).toHaveBeenCalledWith('300');
			});
		});
	});

	describe('Given key "githubToken" with no token set', () => {
		beforeEach(() => {
			mockReadConfig.mockReturnValue({ ...baseConfig, githubToken: undefined });
		});

		it('Then prints null', () => {
			configGet('githubToken');
			expect(logSpy).toHaveBeenCalledWith('null');
		});
	});

	describe('Given an unknown key', () => {
		describe('When configGet is called', () => {
			it('Then calls process.exit(1)', () => {
				expect(() => configGet('unknown')).toThrow('exit');
				expect(exitSpy).toHaveBeenCalledWith(1);
			});

			it('Then logs an error message', () => {
				expect(() => configGet('unknown')).toThrow('exit');
				expect(errorSpy).toHaveBeenCalledWith('Unknown config key: unknown');
			});
		});
	});
});

describe('configSet', () => {
	let logSpy: ReturnType<typeof vi.spyOn>;
	let errorSpy: ReturnType<typeof vi.spyOn>;
	let exitSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.clearAllMocks();
		logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
		errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		exitSpy = vi.spyOn(process, 'exit').mockImplementation(
			(() => { throw new Error('exit'); }) as () => never,
		);
		mockReadConfig.mockReturnValue({ ...baseConfig });
	});

	afterEach(() => {
		logSpy.mockRestore();
		errorSpy.mockRestore();
		exitSpy.mockRestore();
	});

	describe('Given key is "defaultScope" and value is "global"', () => {
		describe('When configSet is called', () => {
			it('Then calls writeConfig with defaultScope set to "global"', () => {
				configSet('defaultScope', 'global');
				expect(mockWriteConfig).toHaveBeenCalledWith(
					expect.objectContaining({ defaultScope: 'global' }),
				);
			});
		});
	});

	describe('Given key is "defaultScope" and value is invalid', () => {
		describe('When configSet is called', () => {
			it('Then calls process.exit(1)', () => {
				expect(() => configSet('defaultScope', 'bad')).toThrow('exit');
				expect(exitSpy).toHaveBeenCalledWith(1);
			});

			it('Then logs the validation error', () => {
				expect(() => configSet('defaultScope', 'bad')).toThrow('exit');
				expect(errorSpy).toHaveBeenCalledWith(
					'defaultScope must be "project" or "global"',
				);
			});

			it('Then does not call writeConfig', () => {
				expect(() => configSet('defaultScope', 'bad')).toThrow('exit');
				expect(mockWriteConfig).not.toHaveBeenCalled();
			});
		});
	});

	describe('Given key is "cache.ttl" and value is "600"', () => {
		describe('When configSet is called', () => {
			it('Then calls writeConfig with cache.ttl set to 600', () => {
				configSet('cache.ttl', '600');
				expect(mockWriteConfig).toHaveBeenCalledWith(
					expect.objectContaining({ cache: { ttl: 600 } }),
				);
			});
		});
	});

	describe('Given key is "cache.ttl" and value is "abc"', () => {
		describe('When configSet is called', () => {
			it('Then calls process.exit(1)', () => {
				expect(() => configSet('cache.ttl', 'abc')).toThrow('exit');
				expect(exitSpy).toHaveBeenCalledWith(1);
			});

			it('Then logs the validation error', () => {
				expect(() => configSet('cache.ttl', 'abc')).toThrow('exit');
				expect(errorSpy).toHaveBeenCalledWith('cache.ttl must be a number');
			});

			it('Then does not call writeConfig', () => {
				expect(() => configSet('cache.ttl', 'abc')).toThrow('exit');
				expect(mockWriteConfig).not.toHaveBeenCalled();
			});
		});
	});

	describe('Given key is "defaultAgent" and value is "null"', () => {
		describe('When configSet is called', () => {
			it('Then calls writeConfig with defaultAgent set to null', () => {
				configSet('defaultAgent', 'null');
				expect(mockWriteConfig).toHaveBeenCalledWith(
					expect.objectContaining({ defaultAgent: null }),
				);
			});
		});
	});

	describe('Given an unknown key', () => {
		describe('When configSet is called', () => {
			it('Then calls process.exit(1)', () => {
				expect(() => configSet('unknownKey', 'val')).toThrow('exit');
				expect(exitSpy).toHaveBeenCalledWith(1);
			});
		});
	});
});
