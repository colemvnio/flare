import { execSync } from 'node:child_process';
import {
	cancel,
	intro,
	isCancel,
	note,
	outro,
	password,
	select,
	spinner,
	text,
} from '@clack/prompts';
import figlet from 'figlet';
import gradient from 'gradient-string';
import { readConfig, writeConfig } from '../config.js';
import {
	forkRepo,
	getAuthenticatedUser,
	getUserOrgs,
	repoExists,
	waitForRepo,
} from '../github.js';

const CATALOG_OWNER = 'colemvnio';
const CATALOG_REPO = 'flare';

function renderBanner(): void {
	const art = figlet.textSync('FLARE', { font: 'Slant', width: 80 });
	console.log(
		gradient(['#ff9a00', '#ff6b35', '#f72585', '#7209b7']).multiline(art),
	);
	console.log();
}

function getGhToken(): string | null {
	try {
		return execSync('gh auth token', { encoding: 'utf-8' }).trim();
	} catch {
		return null;
	}
}

async function pickOwner(token: string, username: string): Promise<{ owner: string; isOrg: boolean }> {
	const catalogType = await select({
		message: 'Who are you setting up for?',
		options: [
			{ value: 'individual', label: 'Just me', hint: 'personal skills catalog' },
			{ value: 'team', label: 'A team or company', hint: 'shared org catalog' },
		],
	});

	if (isCancel(catalogType)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	if (catalogType === 'individual') {
		return { owner: username, isOrg: false };
	}

	// Team: try to list orgs from GitHub
	const orgsSpin = spinner();
	orgsSpin.start('Fetching your GitHub orgs…');
	const orgs = await getUserOrgs(token);
	orgsSpin.stop(orgs.length > 0 ? `Found ${orgs.length} org(s).` : 'No orgs found.');

	if (orgs.length > 0) {
		const picked = await select({
			message: 'Which org?',
			options: orgs.map((org) => ({ value: org, label: org })),
		});

		if (isCancel(picked)) {
			cancel('Setup cancelled.');
			process.exit(0);
		}

		return { owner: picked as string, isOrg: true };
	}

	// Fallback: manual input
	const orgInput = await text({
		message: 'GitHub org name?',
		placeholder: 'acme',
		validate: (val) => (val?.trim() ? undefined : 'Org name is required.'),
	});

	if (isCancel(orgInput)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	return { owner: (orgInput as string).trim(), isOrg: true };
}

async function resolveCatalog(
	token: string,
	owner: string,
	isOrg: boolean,
): Promise<string> {
	const checkSpin = spinner();
	checkSpin.start(
		`Checking for catalog at github.com/${owner}/${CATALOG_REPO}…`,
	);
	const exists = await repoExists(token, owner, CATALOG_REPO);

	if (exists) {
		checkSpin.stop('Found existing catalog.');
		return `https://github.com/${owner}/${CATALOG_REPO}`;
	}

	checkSpin.stop('No catalog found.');

	const forkSpin = spinner();
	forkSpin.start(
		`Forking ${CATALOG_OWNER}/${CATALOG_REPO} into ${owner}…`,
	);

	try {
		const forkUrl = await forkRepo(
			token,
			CATALOG_OWNER,
			CATALOG_REPO,
			isOrg ? owner : undefined,
		);
		forkSpin.message(
			`Waiting for github.com/${owner}/${CATALOG_REPO} to be ready…`,
		);
		await waitForRepo(token, owner, CATALOG_REPO);
		forkSpin.stop('Catalog ready.');
		return forkUrl;
	} catch (err) {
		forkSpin.stop('Failed.');
		throw err;
	}
}

export async function setup(): Promise<void> {
	console.clear();
	renderBanner();

	intro('Welcome to Flare - AI skills for your whole team.');

	const provider = await select({
		message: 'Which Git provider are you using?',
		options: [
			{ value: 'github', label: 'GitHub', hint: 'supported' },
			{ value: 'gitlab', label: 'GitLab', hint: 'coming soon' },
		],
	});

	if (isCancel(provider)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	if (provider !== 'github') {
		cancel('GitLab support is coming soon.');
		process.exit(1);
	}

	const method = await select({
		message: 'How would you like to authenticate?',
		options: [
			{
				value: 'auto',
				label: 'Auto setup',
				hint: 'use your existing GitHub CLI login',
			},
			{
				value: 'manual',
				label: 'Enter a token',
				hint: 'paste a personal access token (PAT)',
			},
		],
	});

	if (isCancel(method)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	let token: string | null = null;

	if (method === 'auto') {
		const tokenSpin = spinner();
		tokenSpin.start('Fetching GitHub token…');
		token = getGhToken();

		if (!token) {
			tokenSpin.stop('Not found.');
			cancel(
				'GitHub CLI not found or not authenticated. Install from https://cli.github.com then run `gh auth login`.',
			);
			process.exit(1);
		}

		tokenSpin.stop('Token fetched.');
	} else {
		const input = await password({
			message: 'Paste your GitHub personal access token:',
		});

		if (isCancel(input) || !input.trim()) {
			cancel('Setup cancelled.');
			process.exit(0);
		}

		token = input.trim();
	}

	const verifySpin = spinner();
	verifySpin.start('Verifying token…');
	const username = await getAuthenticatedUser(token);

	if (!username) {
		verifySpin.stop('Token verification failed.');
		cancel('Invalid token. Check your PAT and try again.');
		process.exit(1);
	}

	verifySpin.stop('Token verified.');

	const { owner, isOrg } = await pickOwner(token, username);

	let remote: string;
	try {
		remote = await resolveCatalog(token, owner, isOrg);
	} catch (err) {
		cancel(err instanceof Error ? err.message : String(err));
		process.exit(1);
	}

	try {
		writeConfig({ ...readConfig(), githubToken: token, remote });
	} catch {
		cancel(
			'Failed to write config to ~/.flare/config.json. Check directory permissions.',
		);
		process.exit(1);
	}

	note(
		`Logged in as @${username} on github.com\nCatalog: ${remote.replace('https://github.com/', 'github.com/')}`,
		'Connected',
	);
	outro("You're all set! Run `flare list` to see available skills.");
}
