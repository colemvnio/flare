import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pc from 'picocolors';
import {
	cancel,
	confirm,
	intro,
	isCancel,
	isTTY,
	multiselect,
	note,
	outro,
	spinner,
	text,
} from '@clack/prompts';

const PRESET_CHAPTERS = [
	{ value: 'overview', label: 'Overview', hint: 'high-level summary' },
	{ value: 'guide', label: 'Guide', hint: 'step-by-step instructions' },
	{ value: 'rules', label: 'Rules', hint: 'constraints and best practices' },
	{ value: 'examples', label: 'Examples', hint: 'code or usage examples' },
	{ value: 'api-reference', label: 'API Reference', hint: 'full API docs' },
	{ value: 'review', label: 'Review', hint: 'review checklist or process' },
];

function kebab(str: string): string {
	return str
		.trim()
		.toLowerCase()
		.replace(/[\s_]+/g, '-')
		.replace(/[^a-z0-9-]/g, '');
}

function titleCase(str: string): string {
	return str
		.split('-')
		.map((word) => (word[0]?.toUpperCase() ?? '') + word.slice(1))
		.join(' ');
}

function skillMd(
	name: string,
	description: string,
	chapters: string[],
): string {
	const refs =
		chapters.length > 0
			? `\n## Reference Chapters\n\n${chapters.map((chapter) => `- \`references/${chapter}.md\``).join('\n')}\n`
			: '';
	return [
		'---',
		`name: ${name}`,
		'type: skill',
		'version: 0.1.0',
		`description: ${description}`,
		'---',
		refs,
		'',
	].join('\n');
}

function chapterMd(name: string): string {
	return `# ${titleCase(name)}\n\n<!-- Add content here. -->\n`;
}

function fileLink(absPath: string, label: string): string {
	const uri = `file://${absPath}`;
	return `\x1b]8;;${uri}\x07${label}\x1b]8;;\x07`;
}

export interface InitOpts {
	description?: string;
	chapters?: string;
}

export async function init(
	nameArg: string | undefined,
	opts: InitOpts,
): Promise<void> {
	const silent =
		!isTTY || (!!nameArg && !!opts.description && opts.chapters !== undefined);

	if (!silent) intro('New skill.');

	// Name
	let name: string;
	if (nameArg) {
		name = kebab(nameArg);
	} else {
		const nameInput = await text({
			message: 'Skill name?',
			placeholder: 'my-skill',
			validate: (val) => (val?.trim() ? undefined : 'Name is required.'),
		});
		if (isCancel(nameInput)) {
			cancel('Cancelled.');
			process.exit(0);
		}
		name = kebab(nameInput as string);
	}

	// Description
	let description: string;
	if (opts.description) {
		description = opts.description;
	} else {
		const descInput = await text({
			message: 'When should an agent load this skill?',
			placeholder: 'Load when working on…',
			validate: (val) => (val?.trim() ? undefined : 'Description is required.'),
		});
		if (isCancel(descInput)) {
			cancel('Cancelled.');
			process.exit(0);
		}
		description = (descInput as string).trim();
	}

	// Chapters
	let chapters: string[] = [];
	if (opts.chapters !== undefined) {
		chapters = opts.chapters
			? opts.chapters.split(',').map(kebab).filter(Boolean)
			: [];
	} else {
		const want = await confirm({ message: 'Add reference chapters?' });
		if (isCancel(want)) {
			cancel('Cancelled.');
			process.exit(0);
		}
		if (want) {
			const selected = await multiselect({
				message: 'Pick chapters (or skip to name your own):',
				options: PRESET_CHAPTERS,
				required: false,
			});
			if (isCancel(selected)) {
				cancel('Cancelled.');
				process.exit(0);
			}
			chapters = selected as string[];

			const custom = await text({
				message:
					'Any custom chapter names? (comma-separated, leave blank to skip):',
				placeholder: 'deep-dive, migration-guide',
			});
			if (isCancel(custom)) {
				cancel('Cancelled.');
				process.exit(0);
			}
			const extras = (custom as string).split(',').map(kebab).filter(Boolean);
			chapters = [...chapters, ...extras];

			if (chapters.length === 0) {
				chapters = ['chapter-1'];
			}
		}
	}

	// Detect if we're inside a catalog repo
	const inCatalog = existsSync('flare.json');
	const skillsBase = inCatalog ? 'skills' : '.';
	const skillDir = join(skillsBase, name);

	if (!silent && !inCatalog) {
		note(
			[
				pc.yellow('No flare.json found here.'),
				'',
				'flare init is meant to run inside your catalog repo.',
				'Clone it first:',
				'',
				pc.dim('  git clone https://github.com/<you>/flare'),
				pc.dim('  cd flare'),
				pc.dim('  flare init'),
				'',
				'Creating the skill here anyway...',
			].join('\n'),
			'Wrong directory?',
		);
	}

	// Scaffold
	if (existsSync(skillDir)) {
		if (!silent) {
			cancel(`"${skillDir}" already exists.`);
		} else {
			process.stderr.write(`error: "${skillDir}" already exists\n`);
		}
		process.exit(1);
	}

	const spin = silent ? null : spinner();
	spin?.start('Scaffolding…');

	mkdirSync(skillDir, { recursive: true });
	writeFileSync(
		join(skillDir, 'SKILL.md'),
		skillMd(name, description, chapters),
		'utf-8',
	);

	if (chapters.length > 0) {
		mkdirSync(join(skillDir, 'references'));
		for (const ch of chapters) {
			writeFileSync(
				join(skillDir, 'references', `${ch}.md`),
				chapterMd(ch),
				'utf-8',
			);
		}
	}

	spin?.stop(`Created ${skillDir}/`);

	if (silent) {
		process.stdout.write(`${skillDir}\n`);
		return;
	}

	const cwd = process.cwd();
	const files = [
		`  ${fileLink(resolve(cwd, skillDir, 'SKILL.md'), `./${skillDir}/SKILL.md`)}`,
		...chapters.map(
			(chapter) =>
				`  ${fileLink(resolve(cwd, skillDir, 'references', `${chapter}.md`), `./${skillDir}/references/${chapter}.md`)}`,
		),
	].join('\n');
	note(files, 'Created — click a file to open it');

	if (inCatalog) {
		note(
			[
				'Publish your skill:',
				'',
				pc.dim(`  git add skills/${name}`),
				pc.dim(`  git commit -m "feat(skills): add ${name}"`),
				pc.dim('  git push'),
				'',
				`CI regenerates ${pc.bold('flare.json')} automatically.`,
				`Then run ${pc.bold('flare pull ' + name)} in any project to install it.`,
			].join('\n'),
			'Next steps',
		);
	} else {
		note(
			[
				`Move ${pc.bold(skillDir + '/')} into your catalog repo's ${pc.bold('skills/')} directory,`,
				'then commit and push — CI regenerates the index automatically.',
			].join('\n'),
			'Next steps',
		);
	}

	outro('Skill scaffolded.');
}
