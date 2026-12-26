# Deploy Slop Chart on Railway

The production app uses one web service and one Postgres service. The [Dockerfile](../Dockerfile) builds the React app and starts Express as a non-root user. No separate frontend service is needed.

## Create the services

1. Add a [PostgreSQL service](https://docs.railway.com/databases/postgresql) to your project. Use a database dedicated to Slop Chart. Configure backups before using real team data.
2. Connect this repository to a web service using its root directory. Railway [detects the Dockerfile](https://docs.railway.com/builds/dockerfiles). Leave custom build and start commands empty.
3. Generate an [HTTPS domain](https://docs.railway.com/networking/public-networking) for the web service. Set the variables below on the web service. Use Railway’s reference picker if the database service has a different name.
4. Set the [HTTP health check](https://docs.railway.com/deployments/healthchecks) to `/api/health`. The process binds to `0.0.0.0` on Railway’s injected `PORT`. Startup runs migrations before listening. The health endpoint queries Postgres.
5. Deploy. Visit `https://your-domain/api/health` and check for `{"ok":true}`. Open the site and try the [two-browser walkthrough](../README.md#try-a-complete-round) on a test team. Test each configured provider against the public domain.

| Variable             | Value                                                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | `${{Postgres.DATABASE_URL}}`, referencing the private, writable database connection                                                |
| `APP_URL`            | The single public origin, e.g. `https://slop.example.org`. If omitted, the app uses `RAILWAY_PUBLIC_DOMAIN` when available.        |
| `BETTER_AUTH_SECRET` | A strong, persistent random secret, e.g. the output of `openssl rand -base64 48`. Keep the same value across deploys and replicas. |

Store secrets in service variables. Keep them out of source control, build arguments and client code. Use the same public origin in the browser, provider callbacks and invitations. When switching to a custom domain, change the provider registrations and `APP_URL` together.

Railway supplies a [visitor IP header](https://docs.railway.com/networking/public-networking/specs-and-limits) that the app reads in a Railway environment. Elsewhere, leave `TRUST_PROXY=0` for direct connections. Set the number of trusted hops only when a controlled reverse proxy replaces incoming forwarded IP headers.

## Email and password

Email sign-up works without mail transport. In that mode addresses are unverified and self-service password resets are unavailable. Enable mail before opening registration to a wider team. This requires verification on email sign-up and enables password resets. Resetting a password invalidates existing sessions.

Set `MAIL_FROM` to a sender your mail service has verified, and choose one transport.

- **HTTPS** — Set `RESEND_API_KEY` to a [Resend](https://resend.com/docs/api-reference/emails/send-email) sending key. This works on Railway tiers that block SMTP.
- **SMTP** — Set `SMTP_URL` to your provider’s connection URL with URL-encoded credentials. Check [Railway’s outbound networking rules](https://docs.railway.com/networking/outbound-networking) before choosing SMTP.

The mail transport is for account verification and recovery. Team invite links can be copied or opened in the inviter’s email client. Round invitations are posted inside Slop Chart.

## Google

Create a web OAuth client following the [Google provider setup](https://better-auth.com/docs/authentication/google). Register `https://your-domain/api/auth/callback/google` as an authorized redirect URI. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. For local development register `http://localhost:3000/api/auth/callback/google` separately.

## Apple

Follow the [Apple provider setup](https://better-auth.com/docs/authentication/apple) to enable Sign in with Apple on an App ID, create a Services ID for the web app, register the HTTPS domain, and create a signing key. Register the exact return URL `https://your-domain/api/auth/callback/apple`.

| Variable            | Value                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| `APPLE_CLIENT_ID`   | Web Services ID                                                                                     |
| `APPLE_TEAM_ID`     | Apple developer team ID                                                                             |
| `APPLE_KEY_ID`      | Key ID for the Sign in with Apple key                                                               |
| `APPLE_PRIVATE_KEY` | Contents of the downloaded `.p8` key, including PEM headers. Literal newlines or escaped `\n` work. |

The server signs a short-lived client secret on startup and renews it daily. The Apple callback accepts the provider’s form POST. Use a real HTTPS domain when testing Apple.

Each provider button is enabled when its full group of settings is present. Redeploy after changing variables. Verify with a provider account and a real inbox before inviting the whole team.
