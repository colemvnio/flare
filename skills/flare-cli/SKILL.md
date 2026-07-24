---
name: flare-cli
type: skill
version: 1.0.1
description: Load when using or troubleshooting the Flare CLI. Covers all commands.
---

# Flare CLI

**Flare** is a CLI for discovering, installing, and managing AI agent skills and prompts from a shared catalog.

## Installation

```sh
npm install -g @tryflare/cli
# or
pnpm add -g @tryflare/cli
```

## Commands

### `flare setup`

Guides you through first-time configuration: GitHub token, fork/remote selection, default scope and agent.

```sh
flare setup
```

### `flare list`

Lists artifacts available in the catalog.

```sh
flare list                          # all artifacts
flare list --type skill             # filter by type
flare list --workspace platform     # filter by workspace
flare list --installed              # only installed artifacts
```

### `flare pull <name>`

Downloads and installs an artifact into detected agent directories.

```sh
flare pull create-skill             # interactive
flare pull create-skill --global    # install globally
flare pull create-skill --agent claude-code  # specific agent only
flare pull create-skill --yes       # skip all prompts
```

### `flare sync`

Re-downloads all installed artifacts from the catalog (useful after a catalog update).

```sh
flare sync
```

### `flare remove <name>`

Removes an installed artifact from all agent directories and updates the lock file.

```sh
flare remove create-skill
```

### `flare config`

Reads and writes CLI configuration (`~/.flare/config.json`).

```sh
flare config list                   # show all settings
flare config get remote             # get one value
flare config set defaultScope global
flare config set githubToken ghp_…
```

### `flare init`

Scaffolds a new skill in the current directory.

```sh
flare init
```

## Lock files

- **Project lock:** `flare-lock.json` in the project root — commit this file.
- **Global lock:** `~/.flare/flare-lock.json` — machine-wide installs.

## Configuration keys

| Key | Default | Description |
|-----|---------|-------------|
| `remote` | catalog URL | Raw base URL for fetching `flare.json` |
| `defaultScope` | `project` | Where to install when `--global` is not passed |
| `defaultAgent` | `null` | Pre-select an agent in non-interactive mode |
| `githubToken` | `null` | GitHub PAT for private catalogs (stored locally, never committed) |
| `cache.ttl` | `300` | Seconds before the local catalog cache expires |
