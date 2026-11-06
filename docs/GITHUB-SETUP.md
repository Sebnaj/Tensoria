# Publish to your private GitHub repository

**Only after creating `Sebnaj/Tensoria` with visibility set to Private, without a starter README or LICENSE**:

```bash
cd Tensoria-GitHub-ready
git remote add origin https://github.com/Sebnaj/Tensoria.git
git push -u origin main
```

If the repository already has an `origin`, use `git remote set-url origin ...`. The local archive contains a starter Git history with one initial commit. GitHub authentication and repository creation must be performed in your account, and must not be simulated.

GitHub web setup: + → New repository → Owner Sebnaj → Repository name Tensoria → Private → Do not initialize with README/.gitignore/license → Create repository.

Once you create it, connected GitHub tools can manage ordinary commits, branches, issues and pull requests if they have write permission. GitHub Actions will run Node test suites on pushes and pull requests.

**Fonts:** The provided source handoff excludes font binaries; restore web KaTeX fonts from your original v0.2 download before distributing a fully functional web bundle.
