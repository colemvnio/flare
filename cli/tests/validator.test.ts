import type { ValidationResult } from '../src/interfaces/validation.js';
import { validateFrontmatter } from '../src/validator.js';

const VALID_DATA = {
	name: 'my-skill',
	type: 'skill',
	version: '1.0.0',
	description: 'A test skill',
};

describe('validateFrontmatter', () => {
	describe('Given complete valid frontmatter', () => {
		let result: ValidationResult;

		beforeEach(() => {
			result = validateFrontmatter(VALID_DATA, 'skills/my-skill/SKILL.md');
		});

		describe('When validated', () => {
			it('Then returns valid true with no errors', () => {
				expect(result.valid).toBe(true);
				expect(result.errors).toHaveLength(0);
			});

			it('Then maps all required fields onto the artifact', () => {
				expect(result.artifact).toMatchObject({
					name: 'my-skill',
					type: 'skill',
					version: '1.0.0',
					description: 'A test skill',
					path: 'skills/my-skill/SKILL.md',
				});
			});

			it('Then optional fields are absent from the artifact', () => {
				expect(result.artifact?.workspace).toBeUndefined();
				expect(result.artifact?.tags).toBeUndefined();
				expect(result.artifact?.internal).toBeUndefined();
			});
		});
	});

	describe('Given frontmatter with optional fields', () => {
		let result: ValidationResult;

		beforeEach(() => {
			result = validateFrontmatter(
				{
					...VALID_DATA,
					workspace: 'platform',
					tags: ['ai', 'search'],
					internal: true,
				},
				'path/SKILL.md',
			);
		});

		describe('When validated', () => {
			it('Then returns valid true', () => {
				expect(result.valid).toBe(true);
			});

			it('Then workspace, tags, and internal appear on the artifact', () => {
				expect(result.artifact?.workspace).toBe('platform');
				expect(result.artifact?.tags).toEqual(['ai', 'search']);
				expect(result.artifact?.internal).toBe(true);
			});
		});
	});

	describe('Given each known artifact type', () => {
		describe('When type is skill', () => {
			it('Then skill is accepted', () => {
				const result = validateFrontmatter(
					{ ...VALID_DATA, type: 'skill' },
					'path/SKILL.md',
				);
				expect(result.valid).toBe(true);
			});
		});
	});

	describe('Given frontmatter with a missing required field', () => {
		describe('When name is absent', () => {
			let result: ValidationResult;

			beforeEach(() => {
				const { name: _name, ...rest } = VALID_DATA;
				result = validateFrontmatter(rest, 'path/SKILL.md');
			});

			it('Then returns valid false', () => {
				expect(result.valid).toBe(false);
			});

			it('Then includes a name error', () => {
				expect(result.errors).toContainEqual({
					field: 'name',
					message: expect.any(String),
				});
			});
		});

		describe('When type is absent', () => {
			let result: ValidationResult;

			beforeEach(() => {
				const { type: _type, ...rest } = VALID_DATA;
				result = validateFrontmatter(rest, 'path/SKILL.md');
			});

			it('Then returns valid false', () => {
				expect(result.valid).toBe(false);
			});

			it('Then includes a type error', () => {
				expect(result.errors).toContainEqual({
					field: 'type',
					message: expect.any(String),
				});
			});
		});

		describe('When version is absent', () => {
			let result: ValidationResult;

			beforeEach(() => {
				const { version: _version, ...rest } = VALID_DATA;
				result = validateFrontmatter(rest, 'path/SKILL.md');
			});

			it('Then returns valid false', () => {
				expect(result.valid).toBe(false);
			});

			it('Then includes a version error', () => {
				expect(result.errors).toContainEqual({
					field: 'version',
					message: expect.any(String),
				});
			});
		});

		describe('When description is absent', () => {
			let result: ValidationResult;

			beforeEach(() => {
				const { description: _description, ...rest } = VALID_DATA;
				result = validateFrontmatter(rest, 'path/SKILL.md');
			});

			it('Then returns valid false', () => {
				expect(result.valid).toBe(false);
			});

			it('Then includes a description error', () => {
				expect(result.errors).toContainEqual({
					field: 'description',
					message: expect.any(String),
				});
			});
		});
	});

	describe('Given frontmatter with invalid field values', () => {
		describe('When name is not a string', () => {
			let result: ValidationResult;

			beforeEach(() => {
				result = validateFrontmatter(
					{ ...VALID_DATA, name: 42 },
					'path/SKILL.md',
				);
			});

			it('Then returns valid false with a name error', () => {
				expect(result.valid).toBe(false);
				expect(result.errors[0].field).toBe('name');
			});
		});

		describe('When type is not a known artifact type', () => {
			let result: ValidationResult;

			beforeEach(() => {
				result = validateFrontmatter(
					{ ...VALID_DATA, type: 'plugin' },
					'path/SKILL.md',
				);
			});

			it('Then returns valid false with a type error', () => {
				expect(result.valid).toBe(false);
				expect(result.errors[0].field).toBe('type');
			});
		});

		describe('When version is not valid semver', () => {
			it.each([
				'1.0',
				'1',
				'1.0.0.0',
				'v1.0.0',
				'latest',
			])('Then %s is rejected with a version error', (version) => {
				const result = validateFrontmatter(
					{ ...VALID_DATA, version },
					'path/SKILL.md',
				);
				expect(result.valid).toBe(false);
				expect(result.errors[0].field).toBe('version');
			});
		});

		describe('When description is not a string', () => {
			let result: ValidationResult;

			beforeEach(() => {
				result = validateFrontmatter(
					{ ...VALID_DATA, description: true },
					'path/SKILL.md',
				);
			});

			it('Then returns valid false with a description error', () => {
				expect(result.valid).toBe(false);
				expect(result.errors[0].field).toBe('description');
			});
		});
	});

	describe('Given frontmatter where all required fields are missing', () => {
		describe('When validated', () => {
			it('Then collects all four errors in a single pass', () => {
				const result = validateFrontmatter({}, 'path/SKILL.md');
				expect(result.valid).toBe(false);
				expect(result.errors).toHaveLength(4);
			});
		});
	});
});
