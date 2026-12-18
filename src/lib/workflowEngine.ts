import type {
  ProductionProject,
  ProjectWorkflow,
  RevisionEntry,
  WorkflowMilestone,
  WorkflowTask,
} from '../shared/schema.js';
import { newId } from './models.js';

const MAX_REVISIONS = 100;

export function ensureWorkflow(project: ProductionProject): ProjectWorkflow {
  if (!project.workflow) {
    project.workflow = {
      tasks: [],
      milestones: [],
      comments: [],
      revisions: [],
    };
  }
  return project.workflow;
}

export function recordRevision(
  project: ProductionProject,
  actor: string,
  category: RevisionEntry['category'],
  summary: string,
): RevisionEntry {
  const wf = ensureWorkflow(project);
  const entry: RevisionEntry = {
    id: newId('rev_'),
    timestamp: new Date().toISOString(),
    actor: actor.slice(0, 120),
    category,
    summary: summary.slice(0, 500),
  };
  wf.revisions = [entry, ...wf.revisions].slice(0, MAX_REVISIONS);
  return entry;
}

export function seedDefaultWorkflow(project: ProductionProject): ProjectWorkflow {
  const wf = ensureWorkflow(project);
  const now = new Date().toISOString();

  if (wf.tasks.length > 0 || wf.milestones.length > 0) {
    return wf;
  }

  const totalDays = Math.max(10, Math.round(project.total_estimated_days || 20));
  const t1Id = newId('tsk_');
  const t2Id = newId('tsk_');
  const t3Id = newId('tsk_');
  const t4Id = newId('tsk_');
  const t5Id = newId('tsk_');
  const t6Id = newId('tsk_');

  const highRiskShot = project.scenes
    .flatMap((sc) =>
      sc.shots.map((sh) => ({
        ref: `S${String(sc.number).padStart(2, '0')}/Sh${String(sh.shot_number).padStart(2, '0')}`,
        risk: sh.continuity_risk,
        diff: sh.difficulty_score,
      })),
    )
    .sort((a, b) => b.risk - a.risk || b.diff - a.diff)[0];

  const tasks: WorkflowTask[] = [
    {
      id: t1Id,
      title: 'Lock screenplay breakdown & scene count',
      description: `Review ${project.scenes.length} scene(s) and approve final shot list before wave-1 compute allocation.`,
      phase: 'development',
      status: 'done',
      priority: 'high',
      assignee: 'Director',
      due_day: Math.max(1, Math.round(totalDays * 0.12)),
      depends_on_task_ids: [],
      updated_at: now,
    },
    {
      id: t2Id,
      title: 'Approve Character DNA & reference sheets',
      description: `Finalize appearance cues and review status for ${project.characters.length} character(s).`,
      phase: 'pre_production',
      status: 'in_progress',
      priority: 'critical',
      assignee: 'Continuity Lead',
      due_day: Math.max(2, Math.round(totalDays * 0.25)),
      depends_on_task_ids: [t1Id],
      updated_at: now,
    },
    {
      id: t3Id,
      title: 'Lock storyboard frames & visual language',
      description: 'Confirm lens, lighting, and composition notes for all hero scenes.',
      phase: 'pre_production',
      status: 'todo',
      priority: 'high',
      assignee: 'Cinematographer',
      due_day: Math.max(3, Math.round(totalDays * 0.35)),
      depends_on_task_ids: [t1Id],
      updated_at: now,
    },
    {
      id: t4Id,
      title: 'Execute Wave-1 hero shot generation',
      description: highRiskShot
        ? `Prioritize highest-risk shot ${highRiskShot.ref} (risk ${highRiskShot.risk.toFixed(2)}) for early look-dev.`
        : 'Submit anchor shots first to validate style and identity continuity.',
      phase: 'generation',
      status: 'todo',
      priority: 'critical',
      assignee: 'AI Producer',
      due_day: Math.max(5, Math.round(totalDays * 0.6)),
      depends_on_task_ids: [t2Id, t3Id],
      linked_shot_ref: highRiskShot?.ref,
      updated_at: now,
    },
    {
      id: t5Id,
      title: 'VFX cleanup, lip-sync & continuity QC',
      description: 'Audit generated shots against Character DNA, props, and location lighting profiles.',
      phase: 'vfx_post',
      status: 'todo',
      priority: 'high',
      assignee: 'VFX Supervisor',
      due_day: Math.max(8, Math.round(totalDays * 0.85)),
      depends_on_task_ids: [t4Id],
      updated_at: now,
    },
    {
      id: t6Id,
      title: 'Final master review & delivery sign-off',
      description: `Confirm ${project.resolution} master, budget variance, and export final production bible.`,
      phase: 'review_delivery',
      status: 'todo',
      priority: 'medium',
      assignee: 'Executive Producer',
      due_day: totalDays,
      depends_on_task_ids: [t5Id],
      updated_at: now,
    },
  ];

  const milestones: WorkflowMilestone[] = [
    {
      id: newId('ms_'),
      title: 'Pre-Production Lock',
      target_day: Math.max(3, Math.round(totalDays * 0.35)),
      status: 'upcoming',
      owner: 'Director',
    },
    {
      id: newId('ms_'),
      title: 'Wave-1 Dailies Review',
      target_day: Math.max(6, Math.round(totalDays * 0.62)),
      status: 'upcoming',
      owner: 'AI Producer',
    },
    {
      id: newId('ms_'),
      title: 'Picture Lock & Delivery',
      target_day: totalDays,
      status: 'upcoming',
      owner: 'Executive Producer',
    },
  ];

  wf.tasks = tasks;
  wf.milestones = milestones;
  recordRevision(project, 'System', 'workflow', `Generated starter workflow (${tasks.length} tasks, ${milestones.length} milestones).`);
  return wf;
}
