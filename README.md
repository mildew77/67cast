# 67cast

Video creator and lead capture platform with a React frontend, ASP.NET Core API, and AWS Lambda services backed by DynamoDB and S3.

## Local development

Requires Node.js 24, npm, and the .NET 10 SDK. See [Accessibility](ACCESSIBILITY.md) for the WCAG target, content requirements, and verification steps.

```sh
cd frontend
npm ci
cd ..
./start-dev.sh
```

Frontend: http://localhost:5173. Backend: https://localhost:7194.
The default backend settings use mock responses. For real authentication and data, copy
`Seminar.Web/appsettings.example.json` to the ignored
`Seminar.Web/appsettings.Development.json` and supply your own API URL.
Use `UseMockFallback: false` for a real backend. Never enable mock authentication in production.
.NET environment variables `Backend__ApiBaseUrl` and `Backend__UseMockFallback` can also configure these values.

## Project layout

- `frontend/src`: React pages and API client.
- `Seminar.Web`: session handling and backend gateway.
- `backend/lambdas`: Python Lambda handlers.
- `backend/template.yaml`: AWS SAM infrastructure template; customize resource names before deployment.

## Deployment

Provide credentials through your local AWS profile, an EC2 IAM role, or your deployment environment.
Keep SSH keys outside the repository and set `SSH_KEY_PATH` and `SSH_HOST` before running
`./deploy-production.sh`. Production settings, SAM deployment settings, credentials,
exported records, and generated output are intentionally excluded from Git.
Do not deploy the development mock settings to production.

## Secret scanning

Install [Gitleaks](https://github.com/gitleaks/gitleaks), then run:

```sh
git config core.hooksPath .githooks
./scripts/scan-secrets.sh
```

The local pre-commit hook scans staged changes and the pre-push hook scans Git history.
Both fail closed if Gitleaks is unavailable. GitHub Actions also scans history on pushes
and pull requests. Git ignores are safeguards; always inspect staged files before committing.
See [SECURITY.md](SECURITY.md).
