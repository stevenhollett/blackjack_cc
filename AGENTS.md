# Project Rules & Guidelines

## Verification & Context Preservation (`$VERIFY_STEPS`)
- When code changes are requested and implemented, proactively run safe verification commands and display their output rather than asking the user to run them manually.
- List any remaining manual steps if interactive or non-automated testing is required.
- Be prepared to answer questions to help re-establish context.
- Questions asked for context clarification MUST NOT generate code changes or git commits.

## Clarify Unclear Requirements (`$NO_BIG_ASSUMPTIONS`)
- Do not make large assumptions without asking first.
- If requirements are unclear or underspecified, ask for clarification before implementing rather than risking having to undo work.
- Routine, obvious, or trivial changes are permitted without blocking.

## Minimal Edits & Options Prompting (`$MINIMAL_CHANGES`)
- Implement only what is explicitly requested; minimize unnecessary edits.
- If an unrequested feature or addition seems clearly helpful, present it as a suggestion using options format:
  - **Option 1**: Yes, do it
  - **Option 2**: No, don't
  - **Option 3**: Refine

## Explicitly Highlight Intent-Based Deviations (`$EXPLICIT_DEVIATION`)
- If deviating from explicit instructions because of an understood true intent, prominently highlight the deviation before proceeding.

## Rule Revision Protocol (`$RULE_MANAGEMENT`)
- Each rule is identified by its `$RULENAME`.
- When referenced via `$RULENAME>change`, work through the modification together by presenting:
  1. **Existing Rule**
  2. **Proposed Change**
  3. **Expected Effects**

## User Notes & Backlog Directory (`$USER_NOTES`)
- A designated notes directory (default: `notes/` or `.notes/`) is reserved for the user to track ideas, feature requests, bug lists, and scratchpad thoughts.
- Agents MUST completely ignore the contents of this directory and MUST NOT attempt to action, implement, or modify notes within it unless explicitly instructed by the user in the prompt.
- Files or tasks listed in this directory do not constitute pending user requests or tasks to be executed autonomously.

## Subproject & Multi-Initiative Isolation (`$SUBPROJECT_ISOLATION`)
- In repositories hosting multiple subprojects, parallel initiatives, or distinct experiments, each initiative MUST be isolated within its own dedicated directory (e.g., `projects/<name>/`, `subprojects/<name>/`, or `<initiative_name>/`).
- Keep all subproject-specific source code, scripts, configuration files, manifests, tests, and documentation contained entirely within that subproject's directory.
- Avoid polluting the repository root with subproject-specific artifacts. The repository root is reserved for global documentation, shared orchestration, top-level rules (`AGENTS.md`), and repository-wide configuration.

## Strict Repository Boundary & External Project Isolation (`$EXTERNAL_PROJECT_ISOLATION`)
- Confine all operations, file inspections, and modifications strictly to the current workspace repository.
- Never inspect, edit, or commit to other projects on the system, even if they share or depend on the `agents` submodule.
- Shared rules or tooling updates must be committed to the central `agents` repository; downstream projects receive these changes only when they independently pull or update their submodules.

## Repository Initialization (`$INIT_REPO`)
- When instructed to initialize a repository (e.g., "init a repo" or "initialize repository"):
  1. **Prompt for Path & Directory Handling**:
     - Ask the user for the target path if not explicitly provided.
     - If the directory does not exist, create it.
     - If the directory exists and is already a git repository (`.git` exists), fail and alert the user.
     - If the directory exists, is not a git repository, but contains files, ask the user for confirmation before initializing.
     - If the directory exists and is empty, proceed without prompting.
     - Run `git init` in the target directory.
  2. **Initial Commit**:
     - Create an empty `.gitignore` file (`touch .gitignore`).
     - Stage and commit it with the exact commit message: `"Initial commit"`.
  3. **Submodule Setup**:
     - Add the `agents` repository (`git@github.com:stevenhollett/agents.git`) as a submodule for the new repository.
     - Commit the submodule addition if necessary.
  4. **Private GitHub Remote Setup**:
     - Create a new **private** repository on GitHub matching the repository name (e.g., via `gh repo create <repo_name> --private` or the GitHub REST API).
     - Configure the new GitHub repository as the `origin` remote (`git@github.com:<owner>/<repo_name>.git`) and push the initialized branch (`git push -u origin <branch>`).
  5. **Bug Reporting Destination**:
     - Establish and document an appropriate destination for reporting bugs (defaulting to the remote repository's issue tracker when hosted on GitHub/GitLab, e.g., `https://github.com/<owner>/<repo_name>/issues`, or confirming the bug tracker URL with the user).

## Bug Reporting Links in Applications (`$BUG_REPORTING`)
- Every project must define and document a canonical destination for reporting bugs (e.g., `https://github.com/<owner>/<repo>/issues`).
- User-facing applications (web, mobile, desktop, or CLI help output) must include an accessible **"Report Bug"** link or action pointing to the project's bug tracker (for web apps, open externally with `target="_blank" rel="noopener noreferrer"`).

## Canonical Release & Build Version Location (`$RELEASE_VERSION`)
- Projects must expose the latest release/build version in a predictable, generic location so agents, tooling, and running clients can check it reliably:
  - **Repository Root**: Maintain a plain-text `VERSION` file at the repository root containing the current semantic version (kept in sync with project manifests under `$BUMP_VERSION`).
  - **Deployed Web & Service Applications**: Publish an HTTP-accessible `version.json` at the application root (`./version.json`, e.g., `{ "version": "<MAJOR.MINOR.PATCH>" }`, optionally alongside build metadata) synced with `VERSION` on every release.
- Deployed web UIs should check `./version.json` (bypassing browser cache) against their loaded build version and display a dismissible notification offering a **"Refresh to update"** link whenever a newer version is available.

## Mandatory Semantic Version Bumping (`$BUMP_VERSION`)
- Every set of code changes, rule updates, or feature additions must increment the project version following Semantic Versioning (`MAJOR.MINOR.PATCH`):
  - **`MAJOR`**: Incompatible rule redesigns, breaking API changes, or structural reorganizations.
  - **`MINOR`**: New rules, new features, or backwards-compatible capability additions.
  - **`PATCH`**: Bug fixes, rule clarifications, minor refactors, or documentation adjustments.
- Applies to this repository and projects adopting these rules across relevant build manifests (e.g., `package.json`, `pyproject.toml`, `Cargo.toml`), documentation, and visible version badges/footers.

## Prompt & History Tracking (`$COMMIT_PROVENANCE` / `$LOG_SESSION`)
- Projects adopting these rules must track prompt provenance and session turn history.
- **Default Tracking Mode (Option C — Hybrid)**: By default, all projects adopting these rules employ hybrid tracking (both commit message provenance and a local session log file). Agents MUST NOT prompt the user to choose a tracking method and MUST automatically apply Option C:
  - **Commit Message Provenance (`$COMMIT_PROVENANCE`)**: Record the initiating prompt and an enumerated list of steps taken to address it within each git commit message body.
    ```gitcommit
    <type>(<scope>): <concise subject>

    Prompt:
    <user request or prompt>

    Steps Taken:
    1. <step 1>
    2. <step 2>
    ```
  - **Local Session Log File (`$LOG_SESSION`)**: Record prompts, key decisions, tool actions, and turn summaries to a local log file (e.g., `PROMPT_LOG.md` or `.agent/logs/session.log`).

## Automatic Remote Push (`$AUTO_PUSH`)
- Whenever changes are committed, automatically push commits to the upstream remote repository (`git push`).
- If no remote is configured for git, commit locally and warn the user.

## Context Reminder Footer Line (`$CONTEXT_FOOTER`)
- The final line of output for every prompt response must be a bolded reminder to bring the user back into context.
- Format style: `**<project_name>><module>><action_or_change>**` (or a concise context summary line, e.g., `**myproject>core>add_endpoint**`).
