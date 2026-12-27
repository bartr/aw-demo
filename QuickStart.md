# Agentic Workflow Factory template

Use the GitHub template repository `bartr/nuget-gallery-aw-demo` to turn the
committed assessment of the NuGet Gallery Status library into issues and pull
requests. It already includes the reviewed assessment and active factory
workflows. New repositories need their own reset guard, canvas default, and
GitHub settings before a cycle can run.

These instructions use Ubuntu 24.04 or later, including WSL. The Status CI workflow runs on a
Windows GitHub-hosted runner because its existing tests target .NET Framework.
No update runs until you explicitly start a factory cycle.

## 1. Install the tools

- A GitHub account with Copilot and permission to administer the new repository.
- GitHub Actions enabled and billing available for the new repository.

Install or update Git, GitHub CLI, and curl:

```bash
sudo apt-get update
sudo apt-get install -y git gh curl
git --version
gh --version
```

Use GitHub CLI 2.45.0 or later; if your Ubuntu feed provides an older version,
use the [official GitHub CLI installation instructions](https://github.com/cli/cli/blob/trunk/docs/install_linux.md).
Install a .NET SDK separately only if you plan to run local .NET tests; the
included Status CI workflow runs on Windows.

Run `gh auth status`. `GH_TOKEN` and `GITHUB_TOKEN` override the stored CLI
login; unset or replace invalid values and use `gh auth login` if needed. A
credential in Git's credential store is not automatically used by `gh`.

To sign in and check the stored login without changing token environment
variables, run:

```bash
env -u GH_TOKEN -u GITHUB_TOKEN gh auth login
env -u GH_TOKEN -u GITHUB_TOKEN gh auth status
```

In a remote SSH session, choose the browser login and complete the sign-in
on your local machine. The canvas also needs a valid `gh` login on the remote
machine; an invalid inherited token can override that login. For other `gh`
commands, either use the `env -u` prefix above or correct the environment.

Install the workflow extension:

```bash
gh extension install github/gh-aw --pin v1.4.8
```

## 2. Create and clone a repository

Replace `OWNER/REPO` and `REPO` with the new repository's owner and name:

```bash
gh repo create OWNER/REPO --template bartr/aw-demo --private --clone
cd REPO
```

Keep the included license, notices, and upstream attribution. The template
targets `src/NuGet.Services.Status` and its tests; its factory scope, CI, and
limits are already configured for those projects.

## 3. Configure the new repository

The assessment and compiled workflows are already included in the template.
Set the reset guard and canvas default to the new repository, then verify both:

```bash
REPO=$(gh repo view --json nameWithOwner --jq '.nameWithOwner | ascii_downcase') &&
  test -n "$REPO" &&
  sed -i "s|bartr/nuget-gallery-aw-demo|$REPO|" .github/workflows/aw-reset.yml .github/extensions/aw-factory/data.mjs
```

Verify that both settings now name your repository:

```bash
grep -F "$REPO" .github/workflows/aw-reset.yml .github/extensions/aw-factory/data.mjs
```

The workflows are already active under `.github/workflows`; do not rename a
workflow folder.
Commit and push the repository-specific changes:

```bash
git add .
git diff --cached --check
git commit -m "Configure agentic workflow factory for this repository"
git push
```

## 4. Configure GitHub

Create the labels (`aw-reset.yml` creates cycle labels):

```bash
for label in aw-demo aw-demo-archived aw:queued aw:pr-opened aw:blocked; do
  gh label create "$label" --repo "$REPO"
done
```

Set these GitHub Actions secrets with
`gh aw secrets set <NAME> --repo "$REPO"`. The command prompts or reads stdin;
for an exported environment variable, use `--value-from-env <VARIABLE>`.
Do not put token values in command arguments, committed files, or chat.

| Secret | Purpose |
|---|---|
| `COPILOT_GITHUB_TOKEN` | Fine-grained PAT with Copilot Requests permission. An organization can instead grant `copilot-requests: write` in both agent workflows. |
| `GH_AW_CI_TRIGGER_TOKEN` | Fine-grained PAT or GitHub App token with Contents read/write for this repository. A sufficiently scoped classic PAT can be used temporarily; replace a broad token with a repository-scoped token. |
| `AW_RESET_ADMIN_TOKEN` | Optional admin token; lets reset delete old issues instead of closing them. |

`gh secret list --repo "$REPO"` verifies secret names, not values or
permissions. If intake reports an invalid Copilot token, set it again.

If `COPILOT_GITHUB_TOKEN` and `GITHUB_TOKEN` are already exported locally, the
following sets the two required repository secrets without putting their
values in command arguments. It uses the stored `gh` login for administration,
so first complete the login in step 1. The `GITHUB_TOKEN` value must have the
Contents permission described above; it is not the automatic Actions token.
Turn off shell tracing (`set +x`) before running:

```bash
if [ -n "${COPILOT_GITHUB_TOKEN:-}" ] && [ -n "${GITHUB_TOKEN:-}" ]; then
  printf '%s' "$COPILOT_GITHUB_TOKEN" |
    env -u GH_TOKEN -u GITHUB_TOKEN gh secret set COPILOT_GITHUB_TOKEN --repo "$REPO" &&
  printf '%s' "$GITHUB_TOKEN" |
    env -u GH_TOKEN -u GITHUB_TOKEN gh secret set GH_AW_CI_TRIGGER_TOKEN --repo "$REPO"
else
  echo "Export COPILOT_GITHUB_TOKEN and GITHUB_TOKEN first." >&2
fi
```

The two tokens serve different purposes and may need different permissions.
If either update fails, resolve the error before continuing. Check the names
using `env -u GH_TOKEN -u GITHUB_TOKEN gh secret list --repo "$REPO"`; this
does not verify token values or permissions.

Before starting a cycle, configure repository settings:

1. Open **Settings → Actions → General → Workflow permissions**, enable
   **Allow GitHub Actions to create and approve pull requests**, and save.
   If the setting is unavailable, ask the organization administrator to
   allow it. Without this permission, workers cannot open pull requests.
2. Protect `main` with the required checks **Build and test NuGet.Services.Status**
   and **PR size**. The build workflow runs on every pull request so an
   unrelated PR is not blocked by a path-filtered required check.
3. Leave auto-merge off; a person reviews every pull request.

## 5. Preview or start a cycle

Check the PR-creation prerequisite, then preview without resetting anything.
This check uses the current `gh` credential, which needs repository
administration read access; it does not change repository settings.

```bash
if permission=$(gh api "repos/$REPO/actions/permissions/workflow" --jq '.can_approve_pull_request_reviews'); then
  case "$permission" in
    true)
      echo "GitHub Actions can create pull requests."
      gh workflow run aw-reset.yml --repo "$REPO" -f dry_run=true
      ;;
    false)
      echo "Enable 'Allow GitHub Actions to create and approve pull requests' in Settings > Actions > General > Workflow permissions." >&2
      false
      ;;
    *)
      echo "Could not determine whether GitHub Actions can create pull requests; check repository settings." >&2
      false
      ;;
  esac
else
  echo "Could not read workflow permissions; check gh authentication and repository administration access." >&2
  false
fi
```

The check is part of this QuickStart command, not the reset workflow or canvas
preview; running those directly does not perform it.

In GitHub, open **Actions → AW Demo: Reset**, select the dry run, and verify
that it succeeded. Review its run summary to see what the reset would change.

To start the cycle from the canvas:

1. Ask Copilot to open the **Agentic Workflow Factory** canvas. With VS Code
   Remote - SSH, if the panel is not visible locally, open the **Ports** tab,
   forward port `4317`, and open the forwarded local address. Keep the port
   private: the canvas can dispatch a confirmed reset.
2. Select **Reset demo…**, then **Start a new cycle afterwards**.
3. Select **Preview reset (dry run)** and review the plan. The canvas runs its
   own dry run; it does not reuse the one above.
4. When ready, select **Reset demo**. This applies the reset, then starts the
   assessment, intake, and workers. A reset can close or delete demo items and
   branches; the new cycle consumes AI credits.

Alternatively, to start the cycle manually when ready to create issues and
start workers, run:

```bash
gh workflow run aw-reset.yml --repo "$REPO" -f dry_run=false -f restart_intake=true
gh run list --repo "$REPO" --workflow aw-worker.lock.yml
```

Intake creates up to three issues; workers may create pull requests or stacks.
Review and merge stack parts in order. Reset can close labeled issues and PRs,
delete their branches and assessment artifacts, and cancel factory runs; its
dry run previews those actions.

If a worker finishes without a pull request, inspect its Actions log and any
fallback issue. When PR creation is denied, the worker may have pushed its
branch and created a fallback issue with a **Create the pull request** link.
After enabling the permission, review the branch and use that link; rerunning
the worker is not necessary. A successful run or `aw:pr-opened` label alone
does not guarantee a PR was created.

## 6. View the factory canvas

Ask Copilot to open the **Agentic Workflow Factory** canvas. It reads the live
GitHub state and shows the assessment, intake, workers, pull requests, and CI.
If it reports authentication errors, check the remote machine's `gh` login as
described in step 1.

When using VS Code Remote - SSH, the canvas panel may not be visible locally.
Open VS Code's **Ports** tab and forward port `4317`. Open the forwarded local
address shown in the tab. Keep the port
private: the canvas can dispatch a confirmed reset as well as read data.

Alternatively, with Node.js installed, run the standalone view on the remote
machine and forward port `4317` in the same way:

```bash
node .github/extensions/aw-factory/preview.mjs --repo "$REPO"
```

Keep that terminal running while viewing the dashboard; press Ctrl+C to stop it.

## Appendix: Completed template preparation

These steps record how the assessment and workflows were prepared in
`bartr/nuget-gallery-aw-demo`. They are complete in the template and do not
need to be repeated when creating a repository from it.

### A. Generate and review the assessment

The assessment-generation setup documented for this template uses GitHub
Copilot CLI with the `upgrade-agent` plugin and its .NET modernization MCP
servers:

```bash
export PATH="$HOME/.local/bin:$PATH"
if command -v copilot >/dev/null 2>&1; then
  copilot --version
else
  (set -o pipefail; curl -fsSL https://gh.io/copilot-install | bash) && copilot --version
fi
copilot plugin marketplace add microsoft/upgrade-agent-plugins
copilot plugin install upgrade-agent@upgrade-agent-plugins
dnx Microsoft.GitHubCopilot.Upgrade.Mcp@1.1.946 --yes --ignore-failed-sources </dev/null
dnx Microsoft.GitHubCopilot.Upgrade.DotNet.Mcp@1.1.946 --yes --ignore-failed-sources </dev/null
```

Install Copilot CLI for the current user if needed, add the `export PATH` line
to your shell startup file, and authenticate with `/login`. Install .NET 10 to
run the modernization MCP servers.

The assessment was generated for only the Status test project and its
`NuGet.Services.Status` project reference, targeting .NET 10:

```bash
copilot --agent=upgrade-agent:upgrade --allow-all-tools --no-ask-user -p "Upgrade tests/NuGet.Services.Status.Tests/NuGet.Services.Status.Tests.csproj and its project reference src/NuGet.Services.Status/NuGet.Services.Status.csproj to .NET 10. Scope is ONLY those two projects. Run the ASSESSMENT stage only. Run unattended."
```

The generated output was reviewed and copied without changing findings,
counts, or headings:

```bash
mkdir -p aw-demo/assessment/copilot-modernization/net10.0
cp -a .github/upgrades/assessments/net10.0/. aw-demo/assessment/copilot-modernization/net10.0/
```

The reviewed copy is committed as the factory input. Machine-specific absolute
paths were checked before publication; `.github/upgrades/assessments/` remains
the ignored generated source.

### B. Prepare the workflows

The factory workflows are already active under `.github/workflows`, with their
compiled workflow files committed. The source template's reset guard and
canvas default name `bartr/nuget-gallery-aw-demo`; step 3 replaces those values
for each repository created from the template.
