import {
  BackupBundleSchema,
  ProductionProjectSchema,
  type BackupBundle,
  type ProductionProject,
} from '../shared/schema.js';
import { newId } from './models.js';

export class MigrationValidationError extends Error {
  details: string[];
  constructor(message: string, details: string[] = []) {
    super(message);
    this.details = details;
  }
}

/**
 * Validates and migrates a raw project_state.json payload (including legacy v0.1.0 Python exports)
 * into a strongly typed ProductionProject while preserving existing IDs.
 */
export function migrateProjectJson(raw: unknown): ProductionProject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new MigrationValidationError('Project JSON must be an object.');
  }

  const candidate = { ...(raw as Record<string, unknown>) };

  // Backward-compatible defaults for partial or legacy v0.1.0 payloads
  if (!candidate.id || typeof candidate.id !== 'string') {
    candidate.id = newId('proj_');
  }
  if (!candidate.created_at || typeof candidate.created_at !== 'string') {
    candidate.created_at = new Date().toISOString();
  }
  if (!candidate.brand || typeof candidate.brand !== 'string') {
    candidate.brand = 'Cloud Dynasty · Cinema Twin';
  }
  if (!candidate.version || typeof candidate.version !== 'string') {
    candidate.version = '0.1.0';
  }
  if (candidate.metadata === undefined || candidate.metadata === null) {
    candidate.metadata = {};
  }

  const parsed = ProductionProjectSchema.safeParse(candidate);
  if (!parsed.success) {
    const details = parsed.error.issues.map(
      (issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`,
    );
    throw new MigrationValidationError('Invalid project JSON schema.', details);
  }

  const project = parsed.data;
  const migratedFrom = project.version;
  return {
    ...project,
    metadata: {
      ...project.metadata,
      ...(migratedFrom === '0.1.0' ? { migrated_from_version: '0.1.0' } : {}),
    },
  };
}

/**
 * Validates a full multi-project backup bundle JSON payload.
 */
export function validateBackupBundle(raw: unknown): BackupBundle {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new MigrationValidationError('Backup bundle must be a JSON object.');
  }

  const parsed = BackupBundleSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues.map(
      (issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`,
    );
    throw new MigrationValidationError('Invalid backup bundle schema.', details);
  }

  const bundle = parsed.data;
  const hasActive = bundle.projects.some((p) => p.id === bundle.active_project_id);
  if (!hasActive) {
    return {
      ...bundle,
      active_project_id: bundle.projects[0].id,
    };
  }
  return bundle;
}
