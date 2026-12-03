#!/usr/bin/env node
/**
 * Copies legacy client-owned projects to companies/{companyId}/projects while
 * retaining each project ID so existing project tag keys remain valid.
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
 *     node scripts/migrate-projects-to-company.mjs --project your-project-id --dry-run
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
 *     node scripts/migrate-projects-to-company.mjs --project your-project-id
 *
 * Add --remove-legacy only after verifying the company-level projects.
 */

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const removeLegacy = args.has('--remove-legacy');
const projectArgIndex = process.argv.indexOf('--project');
const projectId = projectArgIndex >= 0 ? process.argv[projectArgIndex + 1] : process.env.GCLOUD_PROJECT;

if (!projectId) {
  console.error('Missing project id. Pass --project <project-id> or set GCLOUD_PROJECT.');
  process.exit(1);
}

let initializeApp;
let applicationDefault;
let getFirestore;
let FieldValue;
try {
  ({ initializeApp, applicationDefault } = await import('firebase-admin/app'));
  ({ getFirestore, FieldValue } = await import('firebase-admin/firestore'));
} catch {
  console.error('Missing firebase-admin. Install it with: npm install --no-save firebase-admin');
  process.exit(1);
}

initializeApp({ credential: applicationDefault(), projectId });
const db = getFirestore();
const legacyProjects = await db.collectionGroup('projects').get();
let scanned = 0;
let migrated = 0;
let skipped = 0;
let conflicts = 0;

for (const source of legacyProjects.docs) {
  const segments = source.ref.path.split('/');
  if (segments.length !== 6 || segments[0] !== 'companies' || segments[2] !== 'clients' || segments[4] !== 'projects') continue;

  scanned += 1;
  const companyId = segments[1];
  const clientId = segments[3];
  const target = db.doc(`companies/${companyId}/projects/${source.id}`);
  const targetSnap = await target.get();
  if (targetSnap.exists) {
    const current = targetSnap.data() || {};
    const legacy = source.data();
    if (current.name !== legacy.name || current.status !== legacy.status) {
      conflicts += 1;
      console.error(`Conflict: ${target.path} already exists with different project data. Legacy source retained.`);
    } else {
      skipped += 1;
      if (removeLegacy) {
        console.log(`${dryRun ? '[dry-run] Would remove' : 'Removing'} verified legacy project ${source.ref.path}.`);
        if (!dryRun) await source.ref.delete();
      } else {
        console.log(`Skipping ${source.ref.path}: ${target.path} already exists.`);
      }
    }
    continue;
  }

  const { clientId: _legacyClientId, ...project } = source.data();
  console.log(`${dryRun ? '[dry-run] Would migrate' : 'Migrating'} ${source.ref.path} -> ${target.path}`);
  if (!dryRun) {
    const batch = db.batch();
    batch.set(target, {
      ...project,
      migratedFromClientId: clientId,
      updatedAt: FieldValue.serverTimestamp()
    });
    if (removeLegacy) batch.delete(source.ref);
    await batch.commit();
  }
  migrated += 1;
}

console.log(`Done. scanned=${scanned} migrated=${migrated} skipped=${skipped} conflicts=${conflicts} dryRun=${dryRun} removeLegacy=${removeLegacy}`);
if (conflicts) process.exitCode = 2;
