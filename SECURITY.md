# Protecting private data

Never commit SSH/TLS private keys, AWS access keys, passwords, tokens, private environment
settings, database exports, user records, or deployment output. Use IAM roles and external
secret stores for production credentials. Browser frontend variables are public.

This repository excludes private configuration and local credential files. Excluded files
remain on the original machine and are not part of a clone. Git ignore rules do not protect
files added with `git add -f`; secret scanning is an additional safeguard, not a guarantee.

Enable the included Git hooks after cloning and review every staged diff. GitHub Actions
runs after upload, so it cannot prevent the initial disclosure of a newly pushed secret.
Enable GitHub secret scanning and push protection where available.

If a secret is ever published, revoke or rotate it immediately, then remove it from Git
history. Deleting the current file alone does not undo exposure. Report vulnerabilities
privately through GitHub security advisories rather than posting credentials in issues.
