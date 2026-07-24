import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import {
	cancel,
	confirm,
	intro,
	isCancel,
	log,
	note,
	outro,
	password,
	select,
	spinner,
	text,
} from '@clack/prompts';
import {
	CATALOG_DEFAULT_REMOTE,
	CATALOG_OWNER,
	CATALOG_REPO,
	readConfig,
	writeConfig,
} from '@flare/core';
import figlet from 'figlet';
import gradient from 'gradient-string';
import {
	checkRepo,
	forkRepo,
	getAuthenticatedUser,
	getUserOrgs,
	waitForRepo,
} from '../github.js';
import { init } from './init.js';

function renderBanner(): void {
	const art = figlet.textSync('FLARE', { font: 'Slant', width: 80 });
	console.log(
		gradient(['#ff9a00', '#ff6b35', '#f72585', '#7209b7']).multiline(art),
	);
	console.log();
}

function getGhToken(): string | null {
	try {
		return execSync('gh auth token', { encoding: 'utf-8', cwd: homedir() }).trim();
	} catch {
		return null;
	}
}

const EDITORS: Array<{ cmd: string; label: string }> = [
	{ cmd: 'cursor',    label: 'Cursor' },
	{ cmd: 'windsurf',  label: 'Windsurf' },
	{ cmd: 'code',      label: 'VS Code' },
	{ cmd: 'zed',       label: 'Zed' },
	{ cmd: 'webstorm',  label: 'WebStorm' },
	{ cmd: 'idea',      label: 'IntelliJ IDEA' },
	{ cmd: 'pycharm',   label: 'PyCharm' },
	{ cmd: 'goland',    label: 'GoLand' },
];

// JetBrains Toolbox drops shell scripts here when "Generate shell scripts" is enabled.
const TOOLBOX_SCRIPTS = join(homedir(), 'Library', 'Application Support', 'JetBrains', 'Toolbox', 'scripts');

function resolveCmd(cmd: string): string | null {
	// Check $PATH first
	try {
		execSync(`which ${cmd}`, { stdio: 'pipe', cwd: homedir() });
		return cmd;
	} catch {}
	// Check JetBrains Toolbox scripts dir (macOS)
	if (process.platform === 'darwin') {
		const toolboxCmd = join(TOOLBOX_SCRIPTS, cmd);
		if (existsSync(toolboxCmd)) return toolboxCmd;
	}
	return null;
}

function detectEditors(): Array<{ cmd: string; label: string }> {
	const found: Array<{ cmd: string; label: string }> = [];
	for (const ed of EDITORS) {
		const resolved = resolveCmd(ed.cmd);
		if (resolved) found.push({ cmd: resolved, label: ed.label });
	}
	return found;
}

async function offerOpenInEditor(catalogPath: string): Promise<void> {
	const editors = detectEditors();

	if (editors.length === 0) {
		// Fallback: open in Finder on macOS
		if (process.platform === 'darwin') {
			const openNow = await confirm({ message: 'Open folder in Finder?' });
			if (!isCancel(openNow) && openNow) {
				execSync(`open "${catalogPath}"`, { cwd: homedir() });
			}
		}
		return;
	}

	const options = [
		...editors.map((ed) => ({ value: ed.cmd, label: `Open in ${ed.label}` })),
		{ value: 'skip', label: 'Skip' },
	];

	const pick = await select({ message: 'Open the catalog in your editor?', options });
	if (isCancel(pick) || pick === 'skip') return;

	execSync(`${pick} "${catalogPath}"`, { cwd: homedir() });
}

function expandPath(input: string): string {
	const trimmed = input.trim();
	return resolve(trimmed.startsWith('~') ? join(homedir(), trimmed.slice(1)) : trimmed);
}

async function pickOwner(
	token: string,
	username: string,
): Promise<{ owner: string; isOrg: boolean }> {
	const catalogType = await select({
		message: 'Who are you setting up for?',
		options: [
			{
				value: 'individual',
				label: 'Just me',
				hint: 'personal skills catalog',
			},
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
	const orgResult = await getUserOrgs(token);

	if (!orgResult.ok && orgResult.scopeError) {
		orgsSpin.stop('Could not fetch orgs.');
		cancel(
			'Your token needs the read:org scope. Re-generate it at github.com/settings/tokens and run `flare setup` again.',
		);
		process.exit(1);
	}

	const orgs = orgResult.ok ? orgResult.orgs : [];
	orgsSpin.stop(
		orgs.length > 0 ? `Found ${orgs.length} org(s).` : 'No orgs found.',
	);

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
	const catalogSpin = spinner();
	catalogSpin.start('Checking for existing catalog…');
	const check = await checkRepo(token, owner, CATALOG_REPO);

	if (check === 'exists') {
		catalogSpin.stop('Found existing catalog.');
		return `https://github.com/${owner}/${CATALOG_REPO}`;
	}

	if (check === 'error') {
		catalogSpin.stop('Could not access catalog.');
		throw new Error(
			`Could not access github.com/${owner}/${CATALOG_REPO}. Check your token permissions and try again.`,
		);
	}

	catalogSpin.message('Setting up your catalog…');

	try {
		const forkUrl = await forkRepo(
			token,
			CATALOG_OWNER,
			CATALOG_REPO,
			isOrg ? owner : undefined,
		);
		await waitForRepo(token, owner, CATALOG_REPO);
		catalogSpin.stop('Catalog ready.');

		const actionsUrl = `https://github.com/${owner}/${CATALOG_REPO}/settings/actions`;
		log.info(
			[
				'Your catalog uses GitHub Actions to regenerate its index on every push.',
				`Enable it now: ${actionsUrl}`,
				'Set "Allow all actions and reusable workflows".',
			].join('\n'),
		);

		// Auto-confirm after 5s so setup never hangs.
		const autoTimer = setTimeout(() => {
			process.stdin.emit('data', Buffer.from('y\n'));
		}, 5000);

		await confirm({ message: "I've enabled GitHub Actions (auto-continues in 5s)" });
		clearTimeout(autoTimer);

		return forkUrl;
	} catch (err) {
		catalogSpin.stop('Failed.');
		throw err;
	}
}

async function cloneAndInit(remote: string, repoName: string): Promise<void> {
	const rawPath = await text({
		message: 'Where should we clone it?',
		initialValue: `~/Documents/${repoName}`,
		validate: (val) => {
			if (!val?.trim()) return 'Path is required.';
			const expanded = expandPath(val);
			if (existsSync(expanded)) return `${expanded} already exists.`;
		},
	});

	if (isCancel(rawPath)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	const targetPath = expandPath(rawPath as string);
	const cloneSpin = spinner();
	cloneSpin.start(`Cloning into ${targetPath}…`);

	try {
		execSync(`git clone "${remote}" "${targetPath}"`, {
			stdio: 'pipe',
			encoding: 'utf-8',
			cwd: homedir(),
		});
		cloneSpin.stop(`Cloned to ${targetPath}`);
	} catch (err) {
		cloneSpin.stop('Clone failed.');
		const msg = err instanceof Error ? err.message : String(err);
		cancel(`git clone failed: ${msg}`);
		process.exit(1);
	}

	await offerInit(targetPath);
}

async function useExisting(): Promise<void> {
	const rawPath = await text({
		message: 'Path to your local catalog?',
		placeholder: `~/Documents/${CATALOG_REPO}`,
		validate: (val) => {
			if (!val?.trim()) return 'Path is required.';
			const expanded = expandPath(val);
			if (!existsSync(expanded)) return `${expanded} does not exist.`;
			if (!existsSync(join(expanded, 'flare.json')))
				return `No flare.json found in ${expanded} — not a catalog repo.`;
		},
	});

	if (isCancel(rawPath)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	await offerInit(expandPath(rawPath as string));
}

async function offerInit(catalogPath: string): Promise<void> {
	const createNow = await confirm({
		message: 'Create your first skill now?',
	});

	if (isCancel(createNow)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	if (createNow) {
		process.chdir(catalogPath);
		await init(undefined, {});
	}

	await offerOpenInEditor(catalogPath);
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

	let token = '';

	if (method === 'auto') {
		const tokenSpin = spinner();
		tokenSpin.start('Fetching GitHub token…');
		const ghToken = getGhToken();

		if (!ghToken) {
			tokenSpin.stop('Not found.');
			cancel(
				'GitHub CLI not found or not authenticated. Install from https://cli.github.com then run `gh auth login`.',
			);
			process.exit(1);
		}

		token = ghToken;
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

	const existingConfig = readConfig();
	const isFirstSetup = !existingConfig.githubToken || existingConfig.remote !== remote;
	try {
		writeConfig({
			...existingConfig,
			githubToken: token,
			remote,
		});
	} catch {
		cancel(
			'Failed to write config to ~/.flare/config.json. Check directory permissions.',
		);
		process.exit(1);
	}

	const catalogShort = remote.replace('https://github.com/', '');
	const repoName = catalogShort.split('/')[1] ?? CATALOG_REPO;

	note(
		`Logged in as @${username} on github.com\nCatalog: ${catalogShort}`,
		'Connected',
	);

	const action = await select({
		message: 'How would you like to work with your catalog?',
		options: [
			{
				value: 'clone',
				label: 'Clone it to this machine',
				hint: isFirstSetup ? 'recommended' : undefined,
			},
			{
				value: 'existing',
				label: 'I already have it cloned locally',
			},
			{
				value: 'later',
				label: 'Skip for now',
				hint: isFirstSetup ? 'you can always come back' : 'already set up',
			},
		],
	});

	if (isCancel(action)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	if (action === 'clone') {
		await cloneAndInit(remote, repoName);
	} else if (action === 'existing') {
		await useExisting();
	} else {
		note(
			[
				`git clone https://github.com/${catalogShort}`,
				`cd ${repoName}`,
				'flare init',
			].join('\n'),
			"Whenever you're ready",
		);
	}

	outro("You're all set!");
}
