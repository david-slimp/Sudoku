# rock808 Game Development Workflow

## Table of Contents

* [1. Starting a New Task](#1-starting-a-new-task)

  * [A. Before You Start](#a-before-you-start)
  * [B. Branch Naming Conventions](#b-branch-naming-conventions)
* [2. Development Process](#2-development-process)

  * [A. Making Changes](#a-making-changes)
  * [B. Commit Message Format](#b-commit-message-format)
* [3. Builds & Releases](#3-builds--releases)
* [4. Assets & Licensing](#4-assets--licensing)
* [5. Testing](#5-testing)
* [6. Before Opening a PR](#6-before-opening-a-pr)
* [7. Creating a Pull Request](#7-creating-a-pull-request)
* [8. Code Review Process](#8-code-review-process)
* [9. Merging and Cleanup](#9-merging-and-cleanup)
* [10. Best Practices](#10-best-practices)
* [11. CI/CD Guidelines](#11-cicd-guidelines)
* [12. Definition of Done](#12-definition-of-done)
* [13. Common Commands Cheat Sheet](#13-common-commands-cheat-sheet)

---

## 1. Starting a New Task

### A. Before You Start

```bash
# Check the git repo (my own custom script
git_health_check.py

# Update local main safely
git switch main
git pull --rebase origin main

# START UP AI IDE / WINDSURF
- Ask AI:  Look over README.md, CHANGELOG.md and all files in docs/ dir and give me a deep dive in to this what this project is about, key points, possible problem areas.
- Ask AI: Use gh commands to show me all potential issues for this project that we could work on.
- Tell AI:  Let's always follow best practices and create a new local branch (using "switch -c") to work on ISSUE #10, including the issue# in the branch name. We have already done 'git pull --rebase origin main'

 
# Create branch (include issue id)
git switch -c fix/123-clownfish-ai
```

### B. Branch Naming Conventions

| Type          | Prefix      | Example                           |
| ------------- | ----------- | --------------------------------- |
| Feature       | `feature/`  | `feature/123-user-authentication` |
| Bug Fix       | `fix/`      | `fix/456-login-error`             |
| Hotfix        | `hotfix/`   | `hotfix/production-issue`         |
| Documentation | `docs/`     | `docs/api-reference`              |
| Refactor      | `refactor/` | `refactor/data-layer`             |
| Test          | `test/`     | `test/coverage`                   |

---

## 2. Development Process

### A. Making Changes

1. **Keep changes focused**

   * One logical change per commit
   * Small, atomic commits
   * Test as you go
   * Update CHANGELOG.md  as you go!


2. **Frequently sync with main**

   ```bash
   git fetch origin
   git rebase origin/main
   ```

### B. Commit Message Format

Follow **Conventional Commits**:

```
type(scope): brief description (≤50 chars)

Optional body, wrapped at ~72 chars.

- Bullet points are okay
- Use hanging indents

Fixes #123
```

**Common Types:**

* `feat`: New feature
* `fix`: Bug fix
* `docs`: Documentation
* `style`: Code style only
* `refactor`: Refactoring
* `test`: Adding tests
* `chore`: Tooling/build changes

> These drive automated changelogs and release notes.

---

## 3. Builds & Releases

* Dev build: `npm run dev`
* Release build: `npm run build` → outputs to `dist/`
* Tag releases:

  ```bash
  git tag -a vX.Y.Z -m "Release vX.Y.Z"
  git push --tags
  ```
* Optionally: use `semantic-release` or `changesets` to automate versioning and notes.

---

## 4. Assets & Licensing

* Use **Git LFS** for large binaries:

  ```bash
  git lfs install
  echo "*.png filter=lfs diff=lfs merge=lfs -text" >> .gitattributes
  echo "*.wav filter=lfs diff=lfs merge=lfs -text" >> .gitattributes
  ```
* Maintain `ASSET_LICENSES.md` with attribution and license info.
* Confirm license & commercial use rights before committing art/audio.

---

## 5. Testing

* **Unit tests**: core logic and math
* **Integration tests**: systems working together (e.g., AI + physics)
* **Replay harness**: record inputs + RNG seed, then replay to reproduce bugs
* **Visual checks**: snapshots for UI elements
* **Performance budget**: assert FPS ≥ target in key scenes

Run: `npm test`

---

## 6. Before Opening a PR

✅ **Checklist:**

* [ ] Code follows style guide
* [ ] Typecheck/lint/tests/build all pass
* [ ] No stray `console.log` or `debugger`
* [ ] CHANGELOG auto‑generated or updated
* [ ] Documentation updated
* [ ] Screenshots/GIF of the change attached
* [ ] Test plan written (inputs, RNG seeds, repro steps)
* [ ] Performance checked (FPS)
* [ ] Rollback plan or feature flag if risky

---

## 7. Creating a Pull Request

1. Push branch:

   ```bash
   git status                   # to make sure all changes are commited
   git log -n 3 --oneline       # another check to make sure everything is commited
   git push -u origin your-branch-name      # send changes to GitHub
   ```

2. On GitHub:

   * Base: `main` ← Compare: `your-branch`
   * Fill PR template
   * Add reviewers & link issues
   * Attach screenshots/GIFs

OR LOCALLY:
   * use 'gh' commands to create the PR (can be done by Windsurf)
   * gh pr edit 9 --add-assignee @me --add-label bug        # after PR created we can assign it to me and with a label

---

## 8. Code Review Process

1. **Address feedback**

   ```bash
   git add .
   git commit -m "fix: address review comments"
   git push
   ```

2. **After approval**

   ```bash
   git rebase -i origin/main
   git push --force-with-lease
   ```

---

## 9. Merging and Cleanup

1. Merge PR → use **Squash and Merge** (preferred)
2. Delete feature branch (remote + local)

   ```bash
   gh pr view 9 --json mergeable,mergeStateStatus,reviewDecision        # ensure PR is ready for merging
   gh pr checks 9                                                       # ensure PR checks are passing
   gh pr merge 9 --squash --delete-branch --body "$(gh pr view 9 --json body -q '.body')"       # DO the sqaush and merge
   git pull && grep -A 2 '"version":' package.json && grep -A 1 '## \[v[0-9]' CHANGELOG.md      # verify if semantic-release ran to change/set new version
   git switch main
   git pull
   git branch -d your-branch
   git push origin --delete your-branch
   ```

---

## 10. Best Practices

### Code Quality

* Self‑documenting code
* Comments for tricky logic
* DRY principle
* Small, focused functions

### Git Hygiene

* Never push to `main`
* Keep history clean
* Use `.gitignore` effectively

### Security

* Never commit secrets
* Use `.env.example`
* Rotate/update dependencies
* License scan third‑party assets

---

## 11. CI/CD Guidelines

* Pin Node version (`.nvmrc`)
* Pre‑commit hooks (ESLint, Prettier, typecheck)
* CI jobs: typecheck → lint → test → build → perf gate
* Protected `main`: require green CI + ≥1 review
* Upload build artifacts (`dist/`, replay logs)
* Dependabot for dependency updates

---

## 12. Definition of Done

* CI green (typecheck/lint/tests/build/perf)
* Docs updated (README/CHANGELOG/ASSET\_LICENSES)
* Demo clip attached if visual
* Feature flag/rollback plan exists
* Linked issue moved to Done

---

## 13. Common Commands Cheat Sheet

### Branch Management

```bash
git switch -c feature/foo   # create & switch
git switch main             # switch back
git branch -a               # list

git branch -d branch-name   # delete local
git push origin --delete branch-name  # delete remote
```

### Staging & Committing

```bash
git add .                   # stage all
git add path/to/file        # stage file
git add -p                  # stage hunks

git commit -m "feat(ai): add boids schooling"
git commit --amend          # amend last

git rebase -i HEAD~3        # interactive rebase
```

### Syncing

```bash
git fetch origin
git rebase origin/main
git push --force-with-lease # safer than -f
```

### Troubleshooting

```bash
git status                  # working state
git log --oneline --graph --decorate
git restore .               # discard unstaged changes
git fetch origin
git reset --hard origin/main
```

---

*Last updated: 2025-08-22 *
