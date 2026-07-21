const GITHUB_API = 'https://api.github.com';

function ghHeaders(token: string): Record<string, string> {
	return {
		Authorization: `Bearer ${token}`,
		Accept: 'application/vnd.github+json',
	};
}

export async function getAuthenticatedUser(
	token: string,
): Promise<string | null> {
	try {
		const res = await fetch(`${GITHUB_API}/user`, {
			headers: ghHeaders(token),
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { login: string };
		return data.login;
	} catch {
		return null;
	}
}

export async function getUserOrgs(
	token: string,
): Promise<string[]> {
	try {
		const res = await fetch(`${GITHUB_API}/user/orgs`, {
			headers: ghHeaders(token),
		});
		if (!res.ok) return [];
		const orgs = (await res.json()) as { login: string }[];
		return orgs.map((org) => org.login);
	} catch {
		return [];
	}
}

export async function repoExists(
	token: string,
	owner: string,
	repo: string,
): Promise<boolean> {
	try {
		const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}`, {
			headers: ghHeaders(token),
		});
		return res.ok;
	} catch {
		return false;
	}
}

export async function forkRepo(
	token: string,
	owner: string,
	repo: string,
	organization?: string,
): Promise<string> {
	const body: Record<string, unknown> = { default_branch_only: true };
	if (organization) body.organization = organization;

	const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/forks`, {
		method: 'POST',
		headers: { ...ghHeaders(token), 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	});

	if (!res.ok) {
		throw new Error(`Failed to fork catalog: ${res.status} ${res.statusText}`);
	}

	// biome-ignore lint/style/useNamingConvention: GitHub API field name
	const fork = (await res.json()) as { html_url: string };
	return fork.html_url;
}

export async function waitForRepo(
	token: string,
	owner: string,
	repo: string,
	options: { timeoutMs?: number; pollMs?: number } = {},
): Promise<void> {
	const { timeoutMs = 30_000, pollMs = 2_000 } = options;
	const deadline = Date.now() + timeoutMs;

	while (Date.now() < deadline) {
		const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}`, {
			headers: ghHeaders(token),
		});
		if (res.ok) return;
		if (Date.now() + pollMs >= deadline) break;
		await new Promise<void>((resolve) => setTimeout(resolve, pollMs));
	}

	throw new Error(
		`Timed out waiting for github.com/${owner}/${repo}. Check your GitHub account and try again.`,
	);
}
