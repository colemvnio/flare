---
name: create-skill
type: skill
version: 1.0.0
description: Load when creating or adding a new Flare skill to the catalog.
---

# Create a Flare Skill

A **Flare skill** is a directory inside `skills/` that contains a `SKILL.md` file with YAML frontmatter and a markdown body describing the skill's purpose and usage.

## Required frontmatter fields

```yaml
---
name: my-skill        # unique identifier, kebab-case
type: skill           # always "skill" for now
version: 1.0.0        # semver
description: One-line summary loaded when this skill is active.
---
```

## Optional frontmatter fields

```yaml
workspace: platform   # group/team this skill belongs to
tags: typescript, api # comma-separated tags for filtering
internal: true        # hide from public catalog listing
```

## Steps to add a skill

1. Run `flare init` inside a new directory to scaffold the frontmatter and body.
2. Move (or copy) the generated folder into `skills/<name>/` in your catalog repo.
3. Open a pull request — the CI workflow regenerates `flare.json` automatically on merge.

## Validation rules

- All four required fields (`name`, `type`, `version`, `description`) must be present.
- `name` must match the directory name for predictable URLs.
- `version` must follow semver (`MAJOR.MINOR.PATCH`).
- Skills with missing or invalid frontmatter are skipped with a warning; CI still passes.
