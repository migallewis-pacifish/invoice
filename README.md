# Invoice

Angular 18 invoicing application hosted on Firebase, with Node.js 22 Firebase
Functions for document generation, email delivery, storage integrations, reminders,
and PayFast membership payments.

## Deployment

The production Firebase project is `invoice-simple-336`. Functions and the UI are
deployed independently, so a backend-only change does not require a Hosting deploy.

### Prerequisites

- Node.js 22 and npm.
- A Firebase CLI login with access to `invoice-simple-336`, or the configured GitHub service account.
- Firebase Functions, Hosting, Firestore, Storage, Secret Manager, and the required Google APIs enabled for the project.
- A verified Resend sending domain and a PayFast merchant account.

Install the application and Functions dependencies from the repository root:

```bash
npm ci
npm --prefix functions ci
npx firebase-tools login
npx firebase-tools use invoice-simple-336
```

Do not put API keys, OAuth client secrets, merchant credentials, or service-account
JSON in the repository or in `public/config/app-config.json`.

### Configure the UI

The browser reads its Firebase configuration from
`public/config/app-config.json`. Confirm that its `projectId`, `authDomain`,
`storageBucket`, and `apiBaseUrl` target the environment being deployed. The
checked-in `apiBaseUrl` currently points to `http://localhost:8080` and must be
changed to the production API before building the production UI. Firebase browser
configuration is public configuration; provider credentials must remain in Secret
Manager.

### Configure Functions environment values

Copy `functions/.env.example` to a project-specific local environment file:

```bash
cp functions/.env.example functions/.env.invoice-simple-336
```

Set these non-secret values in that file:

```dotenv
PAYFAST_ENVIRONMENT=sandbox
PUBLIC_SITE_URL=https://invoice-simple-336.web.app
PAYFAST_NOTIFY_URL=https://us-central1-invoice-simple-336.cloudfunctions.net/payfastItn
```

Use `PAYFAST_ENVIRONMENT=production` only after a successful sandbox checkout and
ITN test. `PUBLIC_SITE_URL` and `PAYFAST_NOTIFY_URL` must use HTTPS. The environment
file is ignored by Git. The current GitHub Functions workflow does not generate it,
so perform the first parameterised Functions deployment locally, or update the
workflow to create `functions/.env.invoice-simple-336` from GitHub repository
variables before relying on workflow deployments.

### Configure Firebase secrets

Resend and PayFast are required for the default email and membership flows:

```bash
npx firebase-tools functions:secrets:set RESEND_API_KEY --project invoice-simple-336
npx firebase-tools functions:secrets:set RESEND_FROM_EMAIL --project invoice-simple-336
npx firebase-tools functions:secrets:set PAYFAST_MERCHANT_ID --project invoice-simple-336
npx firebase-tools functions:secrets:set PAYFAST_MERCHANT_KEY --project invoice-simple-336
npx firebase-tools functions:secrets:set PAYFAST_PASSPHRASE --project invoice-simple-336
```

`RESEND_FROM_EMAIL` may include a display name, for example
`Invoice App <billing@example.com>`. The address/domain must be verified in Resend.

Set the following secrets when their optional integrations are enabled:

| Integration | Firebase secrets |
| --- | --- |
| Google Workspace email | `GMAIL_OAUTH_CLIENT_ID`, `GMAIL_OAUTH_CLIENT_SECRET`, `GMAIL_OAUTH_REDIRECT_URI` |
| Microsoft 365 email | `MICROSOFT_EMAIL_OAUTH_CLIENT_ID`, `MICROSOFT_EMAIL_OAUTH_CLIENT_SECRET`, `MICROSOFT_EMAIL_OAUTH_REDIRECT_URI`, `MICROSOFT_EMAIL_ALLOWED_TENANTS` |
| Google Drive | `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `DOCUMENT_STORAGE_REDIRECT_URI` |
| Microsoft OneDrive | `MICROSOFT_ONEDRIVE_CLIENT_ID`, `MICROSOFT_ONEDRIVE_CLIENT_SECRET`, `DOCUMENT_STORAGE_REDIRECT_URI` |
| Company SendGrid | `COMPANY_SENDGRID_CREDENTIALS`, `SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY` |

After changing a secret, redeploy the Functions that consume it so the new secret
version is attached to the runtime.

### Verify before deployment

Run the backend tests and create a production UI build:

```bash
npm --prefix functions test
npm run build
```

The compiled UI must be present at `dist/invoice/browser`, which is the Hosting
directory configured in `firebase.json`.

### Deploy Functions locally

Deploy all Functions from the repository root:

```bash
npx firebase-tools deploy --only functions --project invoice-simple-336
```

To reduce risk while testing the new integrations, individual functions can be
deployed first:

```bash
npx firebase-tools deploy --only functions:createMembershipPayment,functions:payfastItn --project invoice-simple-336
npx firebase-tools deploy --only functions:sendDocumentEmail,functions:getEmailProviderConfiguration --project invoice-simple-336
```

After deployment, copy the actual `payfastItn` HTTPS URL into
`PAYFAST_NOTIFY_URL` if it differs, then redeploy `createMembershipPayment`.

### Deploy the UI locally

Build and deploy Firebase Hosting:

```bash
npm run build
npx firebase-tools deploy --only hosting --project invoice-simple-336
```

If Firestore indexes, Firestore rules, or Storage rules changed, deploy them
explicitly as a separate reviewed operation:

```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project invoice-simple-336
```

### Deploy with GitHub Actions

The repository also provides two manual production workflows:

1. Open **GitHub → Actions**.
2. Run **Deploy Firebase Functions** for backend changes. This installs the locked
   Functions dependencies, runs `npm test`, and deploys Functions.
3. Run **Deploy Firebase Hosting** for UI changes. This installs dependencies,
   runs the Angular production build, and publishes the live Hosting channel.

Both workflows use the `FIREBASE_SERVICE_ACCOUNT_INVOICE_SIMPLE_336` repository
secret and deploy to `invoice-simple-336`. Ensure the service account can deploy
Functions/Hosting and access every Secret Manager secret bound to a Function.

### Post-deployment checks

- Open the hosted UI and confirm sign-in, company loading, and an authenticated route.
- Send a test invoice using a selected simple template and a selected designed template; confirm Resend receives the rendered HTML and attachment.
- Check the resulting `emailSendRecords` entry and verify the effective provider and message ID.
- Complete a PayFast sandbox membership checkout and confirm the ITN changes the payment to `complete` and the company membership to `active`.
- Verify Microsoft 365 and Google Workspace authorization callbacks if those secondary providers are enabled.
- Review Firebase Functions logs for provider, secret-access, callback, or permission errors.
- Only switch PayFast to production after the sandbox amount, signature, callback, and membership activation checks pass.

### Rollback

Hosting can be rolled back from the Firebase Hosting release history. For Functions,
redeploy the last known-good Git commit. If a provider credential is suspected of
exposure, rotate it in the provider and Firebase Secret Manager before redeploying.

### Project storage migration

Projects are company-level reusable options stored under `companies/{companyId}/projects`; they are not owned by a client. Before deploying this change to a database with existing projects, preserve their IDs and existing `project:*` tags by running:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json npm run migrate:projects -- --project invoice-simple-336 --dry-run
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json npm run migrate:projects -- --project invoice-simple-336
```

After verifying the migrated projects, the same command can be run with `--remove-legacy` to delete the old client-level documents.

### Legacy SendGrid deployment and operations

Outbound mail has two deliberately separate modes:

- **Default platform email now uses Resend.** The old platform SendGrid configuration is retained only for existing/legacy deployments and should not be configured for new installations.
- **Company-owned SendGrid** uses `COMPANY_SENDGRID_CREDENTIALS`, an administrator-managed Secret Manager JSON value keyed by company ID, for example `{"company-id":{"apiKey":"SG.…","fromEmail":"billing@example.com","fromName":"Example Billing"}}`. Do not put this key in Firestore company documents, frontend configuration, logs, support tickets, or browser forms. After provisioning, an authenticated company member must select **Test connection and verify sender**; the backend tests the key and confirms a verified sender or authenticated domain before recording connected public metadata.

Before deployment, set all applicable Firebase secrets with `firebase functions:secrets:set NAME`, grant the Functions runtime service account secret access, and deploy Functions so the secret bindings take effect. The Nexus SendGrid account must have its sending domain authenticated with valid **DKIM** and **SPF** DNS records. Configure branded link tracking for the Nexus domain (or disable click tracking if it cannot be branded), HTTPS links, bounce/event handling, suppression processing, and a monitored return path. Verify these settings in SendGrid after every DNS or account change.

Optional `NEXUS_EMAIL_HOURLY_LIMIT` and `NEXUS_EMAIL_DAILY_LIMIT` values default to 50 and 250 per company. For legacy company SendGrid delivery, set `SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY` to SendGrid's Event Webhook verification key and enable signed events for `sendGridEventWebhook`; hard bounces, complaints, and unsubscribes populate company suppression records. Operators should monitor `emailSendRecords`, `emailUsage`, and suppression growth for spikes or abuse before raising quotas.

Rotate platform and company API keys on a regular schedule and immediately after suspected exposure. Create a least-privilege replacement key, update the relevant secret, redeploy Functions, run the connection/sender check, send a monitored test, and only then revoke the old key. Rotation must not change the authenticated From domain accidentally; re-check DKIM/SPF, branded links, bounce events, and suppression processing after rotation.

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 18.2.20.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## Email delivery status semantics

Email send records use a provider-neutral lifecycle: `pending`, `sent`, `accepted`,
`deferred`, `delivered`, `dropped`, `bounced`, `complained`, `unsubscribed`, or
`failed`. SendGrid Event Webhook events are authenticated with SendGrid's ECDSA
signature headers and `SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY`; configure the webhook to
post delivered, deferred, dropped, bounce, spam-report, and unsubscribe events.
The outbound `sendRecordId` custom argument is the preferred correlation key, with
the SendGrid message ID as a fallback. Events are deduplicated and provider event
timestamps prevent stale deliveries from regressing a newer state.

Gmail API `messages.send` confirms that Gmail accepted the message into its send
pipeline, not that the recipient's server or mailbox received it. Gmail sends are
therefore stored as `accepted`. Microsoft Graph `sendMail` returns acceptance for
processing and does not provide a delivery receipt in this integration, so those
sends are also stored as `accepted` (or `sent` if a future adapter can only confirm
submission). Neither provider is labelled `delivered` without an authenticated
provider delivery event.

Hard bounces, spam complaints, and unsubscribes create a company/client-associated,
hashed-recipient suppression record. All providers consult that record before a
send and block active suppressions. Transient deferrals, policy blocks, and drops
remain actionable status warnings but do not permanently suppress the recipient.
