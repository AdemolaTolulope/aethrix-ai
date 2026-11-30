# Publishing this repository (one-time, 60 seconds)

The code is committed locally and ready. The GitHub token supplied could **create**
the repository and read its metadata, but every write was refused:

```
PUT  /repos/.../contents/.probe        → 403 Resource not accessible by personal access token
POST /repos/.../git/refs               → 403 Resource not accessible by personal access token
PATCH /repos/...                       → 403 Resource not accessible by personal access token
```

That is not a code problem. A fine-grained token only reaches the repositories that
were **selected when it was created** — and `aethrix-ai` was created afterwards, so it
is not in that list yet.

## Fix it in three clicks

1. Open <https://github.com/settings/personal-access-tokens> and click the token.
2. **Repository access** → either *All repositories*, or *Only select repositories* and add
   `AdemolaTolulope/aethrix-ai`.
3. **Permissions → Repository permissions**:
   - **Contents: Read and write** ← the essential one
   - **Workflows: Read and write** ← needed because this repo contains `.github/workflows/`
   - **Pages: Read and write** *(optional, lets the deploy job enable Pages itself)*
   - **Metadata: Read** is added automatically.
4. **Save**, then paste the token back into the chat. The push takes seconds and I will
   verify every file and every URL afterwards.

> Classic tokens instead of fine-grained? Tick the `repo` and `workflow` scopes.

## Or push it yourself

Unzip `aethrix-ai-source.zip` (or clone from `aethrix-ai.bundle`), then:

```bash
cd aethrix-ai
git remote add origin https://github.com/AdemolaTolulope/aethrix-ai.git
git branch -M main
git push -u origin main
```

Then enable the live demo: **Settings → Pages → Source: GitHub Actions**. The workflow
`.github/workflows/deploy-pages.yml` publishes the static build automatically, and the
demo appears at <https://ademolatolulope.github.io/aethrix-ai/>.

## After the push, verify

```bash
gh repo view AdemolaTolulope/aethrix-ai --web
curl -s https://api.github.com/repos/AdemolaTolulope/aethrix-ai | grep -E '"size"|"default_branch"'
```
