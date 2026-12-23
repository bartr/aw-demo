# Set up the Agentic Workflow Factory on a copied repository

This guide lists what to install, add, and configure after you copy a repository, so that a .NET modernization assessment turns into issues, parallel agent runs, and pull requests. It follows what was done on [spboyer/nuget-gallery-aw-demo](https://github.com/spboyer/nuget-gallery-aw-demo), called the demo repository below. Every file it names is in the demo repository at commit `fb491f2`.

When you finish, the repository runs this loop:

1. You commit a GitHub Copilot modernization assessment.
2. The intake workflow reads it and opens up to three issues.
3. Intake starts one worker workflow per issue, and the workers run in parallel.
4. Each worker opens one pull request of at most 400 changed lines, or a stack of up to four pull requests.
5. Your build and the `PR size` check run on each pull request. A person reviews and merges.

Intake and the workers are [GitHub Agentic Workflows](https://github.github.com/gh-aw/) (gh-aw). They are Markdown files that `gh aw compile` turns into GitHub Actions workflows.

## Before you start

- Choose an organization repository if you can. An organization repository can bill Copilot through the Actions token. A personal repository needs a personal access token (PAT).
- Confirm that GitHub Actions can run in the repository. On the demo repository, a private repository under a personal account failed before any job started because of an Actions billing block. Making the repository public cleared it.
- If the repository is public, everything the agents write is public. Keep secrets and internal context out of issues and pull requests.
- Make sure that the account or organization that pays for agent runs has a GitHub Copilot plan.

## Install the tools

| Tool | Version on the demo | Install | Used for |
|---|---|---|---|
| GitHub CLI (`gh`) | 2.103.3 | [cli.github.com](https://cli.github.com) | Every step |
| gh-aw extension | v1.4.8 | `gh extension install github/gh-aw --pin v1.4.8` | Compiling workflows and setting secrets |
| GitHub Copilot CLI | 1.0.124 | [Installing GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli) | Running the assessment |
| upgrade-agent plugin | 1.1.946 | See step 1 | Running the assessment |
| .NET SDK | 10.0.100, from `global.json` | [dotnet.microsoft.com](https://dotnet.microsoft.com/download) | The assessment tools and local builds |

You need Node.js only for the optional canvas.

## Step 0. Copy the repository without forking

A copy has no fork link and no upstream history.

1. Create an empty repository and clone it.

	```
	gh repo create <owner>/<repo> --private --clone
	cd <repo>
	```

2. Pin one upstream commit. Export its files into your repository and commit them.

	```
	git init -q ../upstream
	git -C ../upstream fetch -q --depth 1 https://github.com/<upstream-owner>/<upstream-repo>.git <commit-sha>
	git -C ../upstream archive --format=tar -o ../upstream.tar FETCH_HEAD
	tar -xf ../upstream.tar
	git add -A
	git commit -m "chore: import <upstream-owner>/<upstream-repo> snapshot <short-sha>"
	```

3. Stop upstream automation from running. Move each upstream workflow, `CODEOWNERS` file, and repository policy file into `.github/upstream-inert/`. A workflow file outside `.github/workflows/` does not run.
4. Keep the license and notice files unchanged. Add an `UPSTREAM.md` that records the upstream URL, commit, and license. The demo repository has [an example](https://github.com/spboyer/nuget-gallery-aw-demo/blob/main/UPSTREAM.md).
5. Pick one small component whose tests pass today. Add a build-and-test workflow for that component alone. The demo uses `NuGet.Services.Status`, which has 248 tests, and [`status-lib-ci.yml`](https://github.com/spboyer/nuget-gallery-aw-demo/blob/main/.github/workflows/status-lib-ci.yml).
6. Push: `git push -u origin HEAD:main`.

## Step 1. Run the assessment and commit the report

The modernization tool, not an agent, decides the findings. You run it once on your machine and commit its output.

1. Install the upgrade-agent plugin for Copilot CLI.

	```
	copilot plugin marketplace add microsoft/upgrade-agent-plugins
	copilot plugin install upgrade-agent@upgrade-agent-plugins
	```

2. Download the tool's MCP servers before the run. A cold download took 77 seconds on the demo, and the MCP handshake times out after 60 seconds. These commands start MCP servers, which wait for standard input; on Ubuntu, redirect input from `/dev/null` so they exit after the download.

	```bash
	dnx Microsoft.GitHubCopilot.Upgrade.Mcp@1.1.946 --yes --ignore-failed-sources </dev/null
	dnx Microsoft.GitHubCopilot.Upgrade.DotNet.Mcp@1.1.946 --yes --ignore-failed-sources </dev/null
	```

3. Run the assessment stage only. This example uses the demo projects; replace them with your chosen projects when assessing another repository.

	```
	copilot --agent=upgrade-agent:upgrade --allow-all-tools --no-ask-user -p "Upgrade tests/NuGet.Services.Status.Tests/NuGet.Services.Status.Tests.csproj and its project reference src/NuGet.Services.Status/NuGet.Services.Status.csproj to .NET 10. Scope is ONLY those two projects. Run the ASSESSMENT stage only. Run unattended."
	```

	On the demo, this run took 30 minutes and used 30 AI credits (AIC).

4. Copy the report from `.github/upgrades/assessments/<target>/` to `aw-demo/assessment/copilot-modernization/<target>/`. Do not edit the findings. If the repository is public, replace absolute local paths with repository-relative paths.
5. Commit the report.

## Step 2. Add the factory files

Get the files from the demo repository at commit `fb491f2`.

```
git clone --filter=blob:none --sparse https://github.com/spboyer/nuget-gallery-aw-demo.git ../aw-demo-ref
git -C ../aw-demo-ref sparse-checkout set .github aw-demo
git -C ../aw-demo-ref checkout fb491f2
```

Copy these files into the same paths in your repository.

| File | What it does | Needed |
|---|---|---|
| `.github/workflows/aw-intake.md` | Intake agent. Reads the assessment, opens up to three issues, and starts one worker per issue. | Yes |
| `.github/workflows/aw-worker.md` | Worker agent. Changes the code for one issue, runs the build and tests, and opens one pull request or a stack. | Yes |
| `.github/workflows/aw-assessment.yml` | Publishes the committed report as the `modernization-assessment` artifact and can start intake. Uses no model. | Yes |
| `.github/workflows/aw-stack-ci.yml` | Starts CI on stacked pull requests after the first. The worker starts it. | Yes |
| `.github/workflows/pr-size.yml` | Fails an agent pull request that has more changed lines than the line budget. | Yes |
| `.github/aw-factory.json` | Line budget and stack size, which the worker and `PR size` read at run time. | Yes |
| `.github/workflows/aw-reset.yml` | Starts a numbered cycle and cleans up the previous cycle's issues, pull requests, and branches. | Recommended |
| `.gitattributes` line `.github/workflows/*.lock.yml linguist-generated=true` | Collapses the generated lock files in pull request diffs. | Recommended |
| `aw-demo/scripts/restart-demo.ps1` | Reruns the assessment on your machine and starts a new cycle. | Optional |
| `.github/extensions/aw-factory/` and `.github/workflows/aw-factory-canvas-tests.yml` | The Copilot app canvas that shows the factory. The factory runs without it. | Optional |

Do not copy `aw-intake.lock.yml`, `aw-worker.lock.yml`, or `.github/aw/actions-lock.json`. `gh aw compile` writes them in step 3. You do not need `gh aw init`. The demo repository never ran it.

## Step 3. Change the repository-specific values

Find every line that names the demo's component, repository, target framework, or CI workflow:

```
git grep -n -E "NuGet\.Services\.Status|nuget-gallery-aw-demo|net10\.0|Status library" -- .github aw-demo ":!*.lock.yml" ":!aw-demo/assessment" ":!.github/extensions" ":!aw-demo/*.md"
```

On the demo repository, this command finds 36 lines in 7 files. Change each one to match your repository.

| Value | Demo setting | Where |
|---|---|---|
| Files workers may change | The Status library, its tests, `Directory.Packages.props`, and `Directory.Build.targets` | `allowed-files` and the Scope section in `aw-worker.md`, the Scope section in `aw-intake.md`, and `scope.allowedFiles` in `aw-factory.json` |
| Projects restored before the agent starts | The two Status project files | The **Warm the .NET SDK** step in `aw-worker.md` |
| Validation commands | `dotnet build` and `dotnet test` on the Status projects | The Steps section in `aw-intake.md` and `scope.validation` in `aw-factory.json` |
| Assessment folder | `aw-demo/assessment/copilot-modernization/net10.0` | `aw-intake.md`, `aw-assessment.yml`, and `aw-factory.json` |
| CI workflow name | `Status library CI` | Your CI workflow, the Validation section in `aw-worker.md`, and `aw-factory.json` |
| Repository guard | `spboyer/nuget-gallery-aw-demo` | `EXPECTED_REPO` in `aw-reset.yml` and `$Repo` in `restart-demo.ps1` |

If your repository has no `global.json`, change the `actions/setup-dotnet` step in `aw-worker.md` to name an SDK version.

The grep does not find the limits. Keep or change them.

| Limit | Demo setting | Where |
|---|---|---|
| Issues and workers per cycle | 3 | `create-issue.max` and `dispatch-workflow.max` in `aw-intake.md` |
| Changed lines per pull request | 400 | `lineBudget` in `aw-factory.json` |
| Pull requests per stack | 4 | `maxParts` in `aw-factory.json` and `create-pull-request.max` in `aw-worker.md` |
| AIC per intake run, and per day | 10 and 100 | `max-ai-credits` and `max-daily-ai-credits` in `aw-intake.md` |
| AIC per worker run | 60 | `max-ai-credits` in `aw-worker.md` |
| Network access for workers | `defaults` and `dotnet` | `network.allowed` in `aw-worker.md` |

For an organization repository with central Copilot billing, add `copilot-requests: write` to the `permissions` block in both `.md` files. You then do not need the `COPILOT_GITHUB_TOKEN` secret. See [gh-aw authentication](https://github.github.com/gh-aw/reference/auth/).

Compile, then commit the `.md` files with the generated files.

```
gh aw compile
git add .github aw-demo
git commit -m "feat: add agentic workflow factory"
```

On Windows, `git status` can show the lock files as changed when only their line endings differ. With gh-aw v1.4.8, compiling the demo's unchanged `.md` files gives the committed lock files with no content change.

## Step 4. Create labels, secrets, and settings

Create the labels that the workflows use. `aw-reset.yml` creates each cycle's `aw-cycle:c<n>` label.

In bash:

```
for l in aw-demo aw-demo-archived aw:queued aw:pr-opened aw:blocked; do gh label create "$l" -R <owner>/<repo>; done
```

In PowerShell:

```
'aw-demo','aw-demo-archived','aw:queued','aw:pr-opened','aw:blocked' | ForEach-Object { gh label create $_ -R <owner>/<repo> }
```

Set the secrets with `gh aw secrets set <NAME> -R <owner>/<repo>`.

| Secret | Needed | Value |
|---|---|---|
| `COPILOT_GITHUB_TOKEN` | Yes, unless you use `copilot-requests: write` | Fine-grained PAT with the **Copilot Requests** permission |
| `GH_AW_CI_TRIGGER_TOKEN` | Yes | Fine-grained PAT or GitHub App token with **Contents: Read and write** on this repository only. Without it, agent pull requests do not start CI. |
| `AW_RESET_ADMIN_TOKEN` | No | A repository admin token. With it, reset deletes old issues instead of closing them. |

If intake fails at **Validate COPILOT_GITHUB_TOKEN secret**, set the secret again. On the demo repository, the first save stored an empty value.

Change these repository settings:

1. In **Settings > Actions > General > Workflow permissions**, turn on **Allow GitHub Actions to create and approve pull requests**. Without it, workers cannot open pull requests.
2. Protect `main`. Require the job name of your build workflow and the `PR size` check. Branch protection matches job names, not workflow names. On the demo repository, the build job is `Build and test NuGet.Services.Status`. The demo repository does not protect `main`, but a customer repository should.
3. Leave auto-merge off. A person reviews every agent pull request.

## Step 5. Run the first cycle

1. Preview the reset: `gh workflow run aw-reset.yml -f dry_run=true`.
2. Start a cycle: `gh workflow run aw-reset.yml -f dry_run=false -f restart_intake=true`.

	If you did not add `aw-reset.yml`, create the `aw-cycle:c1` label and run `gh workflow run aw-assessment.yml -f cycle=c1 -f start_intake=true`.

3. Watch the workers: `gh run list --workflow aw-worker.lock.yml`. Expect up to three runs at the same time.
4. Review and merge each pull request. Merge a stack in order, starting with the pull request that targets `main`.

On the demo repository, a three-issue cycle took 15 to 17 minutes and 55 to 79 AIC, and it opened four pull requests.

A person decides at two points: starting a cycle, and merging each pull request. Approving issues before workers start, and merging without review, are possible additions that the demo repository does not implement.

## Shortcut: copy the demo repository

To show the factory without adapting it, copy the demo repository instead of the upstream repository. Use step 0 with `https://github.com/spboyer/nuget-gallery-aw-demo.git` and commit `fb491f2`. The assessment, the workflows, and the compiled lock files already match the code. Change `EXPECTED_REPO` in `aw-reset.yml` and `$Repo` in `restart-demo.ps1`, then do steps 4 and 5.

## Related files

- `factory-architecture.png` is the diagram of this loop.
- [`aw-demo/ADOPT.md`](https://github.com/spboyer/nuget-gallery-aw-demo/blob/main/aw-demo/ADOPT.md) is the one-page checklist in the demo repository.
- [`aw-demo/CONTRACT.md`](https://github.com/spboyer/nuget-gallery-aw-demo/blob/main/aw-demo/CONTRACT.md) describes the markers that intake and the workers write on issues and pull requests.
