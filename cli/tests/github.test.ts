import { forkRepo, getAuthenticatedUser, waitForRepo } from '../src/github.js';

const TOKEN = 'ghp_test';

describe('getAuthenticatedUser', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	describe('Given a valid token', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ login: 'colemvnio' }),
			});
		});

		it('Then returns the GitHub username', async () => {
			expect(await getAuthenticatedUser(TOKEN)).toBe('colemvnio');
		});

		it('Then calls /user with Bearer auth', async () => {
			await getAuthenticatedUser(TOKEN);
			expect(mockFetch).toHaveBeenCalledWith(
				'https://api.github.com/user',
				expect.objectContaining({
					headers: expect.objectContaining({
						Authorization: `Bearer ${TOKEN}`,
					}),
				}),
			);
		});
	});

	describe('Given the API returns an error', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: false, status: 401 });
		});

		it('Then returns null', async () => {
			expect(await getAuthenticatedUser(TOKEN)).toBeNull();
		});
	});

	describe('Given fetch throws', () => {
		beforeEach(() => {
			mockFetch.mockRejectedValue(new Error('Network error'));
		});

		it('Then returns null', async () => {
			expect(await getAuthenticatedUser(TOKEN)).toBeNull();
		});
	});
});

describe('forkRepo', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	describe('Given the fork succeeds', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: true,
				json: () =>
					Promise.resolve({
						html_url: 'https://github.com/testuser/flare',
						full_name: 'testuser/flare',
					}),
			});
		});

		it('Then returns the fork html_url', async () => {
			const url = await forkRepo(TOKEN, 'colemvnio', 'flare');
			expect(url).toBe('https://github.com/testuser/flare');
		});

		it('Then POSTs to the forks endpoint with default_branch_only', async () => {
			await forkRepo(TOKEN, 'colemvnio', 'flare');
			expect(mockFetch).toHaveBeenCalledWith(
				'https://api.github.com/repos/colemvnio/flare/forks',
				expect.objectContaining({
					method: 'POST',
					body: JSON.stringify({ default_branch_only: true }),
				}),
			);
		});
	});

	describe('Given the API returns an error', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: false,
				status: 403,
				statusText: 'Forbidden',
			});
		});

		it('Then throws with the status in the message', async () => {
			await expect(forkRepo(TOKEN, 'colemvnio', 'flare')).rejects.toThrow(
				'403',
			);
		});
	});
});

describe('waitForRepo', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	describe('Given the repo is immediately available', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: true });
		});

		it('Then resolves without polling', async () => {
			await expect(
				waitForRepo(TOKEN, 'testuser', 'flare', { timeoutMs: 5_000, pollMs: 0 }),
			).resolves.toBeUndefined();
			expect(mockFetch).toHaveBeenCalledTimes(1);
		});

		it('Then calls the repos endpoint with auth', async () => {
			await waitForRepo(TOKEN, 'testuser', 'flare', { timeoutMs: 5_000, pollMs: 0 });
			expect(mockFetch).toHaveBeenCalledWith(
				'https://api.github.com/repos/testuser/flare',
				expect.objectContaining({
					headers: expect.objectContaining({
						Authorization: `Bearer ${TOKEN}`,
					}),
				}),
			);
		});
	});

	describe('Given the repo becomes available after a retry', () => {
		beforeEach(() => {
			mockFetch
				.mockResolvedValueOnce({ ok: false, status: 404 })
				.mockResolvedValue({ ok: true });
		});

		it('Then resolves after the second poll', async () => {
			await expect(
				waitForRepo(TOKEN, 'testuser', 'flare', { timeoutMs: 5_000, pollMs: 0 }),
			).resolves.toBeUndefined();
			expect(mockFetch).toHaveBeenCalledTimes(2);
		});
	});

	describe('Given the repo never becomes available', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: false, status: 404 });
		});

		it('Then throws a timeout error', async () => {
			await expect(
				waitForRepo(TOKEN, 'testuser', 'flare', { timeoutMs: 0, pollMs: 0 }),
			).rejects.toThrow('Timed out');
		});
	});
});
