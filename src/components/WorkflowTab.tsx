import { useState } from 'react';
import {
  WORKFLOW_PHASES,
  WORKFLOW_PRIORITIES,
  WORKFLOW_TASK_STATUSES,
  type ProductionProject,
  type WorkflowPhase,
  type WorkflowPriority,
  type WorkflowTaskStatus,
} from '../types';

interface WorkflowTabProps {
  project: ProductionProject;
  onSeedWorkflow: () => Promise<void>;
  onAddTask: (payload: {
    title: string;
    description: string;
    phase: WorkflowPhase;
    status: WorkflowTaskStatus;
    priority: WorkflowPriority;
    assignee: string;
    due_day: number;
    linked_shot_ref?: string;
  }) => Promise<void>;
  onUpdateTask: (taskId: string, patch: { status?: WorkflowTaskStatus; priority?: WorkflowPriority }) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onAddMilestone: (payload: { title: string; target_day: number; owner: string }) => Promise<void>;
  onUpdateMilestone: (id: string, patch: { status: 'upcoming' | 'at_risk' | 'completed' }) => Promise<void>;
  onDeleteMilestone: (id: string) => Promise<void>;
  onAddComment: (payload: {
    author: string;
    entity_type: 'project' | 'scene' | 'shot' | 'task';
    entity_ref: string;
    text: string;
  }) => Promise<void>;
}

const PHASE_LABEL: Record<WorkflowPhase, string> = {
  development: 'Development',
  pre_production: 'Pre-Production',
  generation: 'AI Generation',
  vfx_post: 'VFX & Post',
  review_delivery: 'Review & Delivery',
};

const PRIORITY_COLOR: Record<WorkflowPriority, string> = {
  low: 'text-[#AAB7C8]',
  medium: 'text-[#D9E0E8]',
  high: 'text-[#C8A96B]',
  critical: 'text-red-300',
};

export function WorkflowTab({
  project,
  onSeedWorkflow,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onAddMilestone,
  onUpdateMilestone,
  onDeleteMilestone,
  onAddComment,
}: WorkflowTabProps) {
  const wf = project.workflow ?? { tasks: [], milestones: [], comments: [], revisions: [] };
  const [phaseFilter, setPhaseFilter] = useState<'all' | WorkflowPhase>('all');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskPhase, setTaskPhase] = useState<WorkflowPhase>('pre_production');
  const [taskPriority, setTaskPriority] = useState<WorkflowPriority>('medium');
  const [taskAssignee, setTaskAssignee] = useState('Producer');
  const [taskDueDay, setTaskDueDay] = useState('5');

  const [msTitle, setMsTitle] = useState('');
  const [msDay, setMsDay] = useState('10');
  const [msOwner, setMsOwner] = useState('Director');

  const [commentAuthor, setCommentAuthor] = useState('Producer');
  const [commentRef, setCommentRef] = useState('Project');
  const [commentText, setCommentText] = useState('');

  const visibleTasks =
    phaseFilter === 'all' ? wf.tasks : wf.tasks.filter((t) => t.phase === phaseFilter);

  const doneCount = wf.tasks.filter((t) => t.status === 'done').length;
  const blockedCount = wf.tasks.filter((t) => t.status === 'blocked').length;

  return (
    <div className="space-y-6">
      {/* Header & Seed */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Production Workflow &amp; Revision Ledger
          </h2>
          <p className="text-xs text-[#AAB7C8] mt-0.5">
            {wf.tasks.length} task(s) · {doneCount} done · {blockedCount} blocked · {wf.milestones.length} milestone(s)
          </p>
        </div>
        {wf.tasks.length === 0 && wf.milestones.length === 0 && (
          <button
            type="button"
            onClick={onSeedWorkflow}
            className="rounded bg-[#C8A96B] px-4 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82]"
          >
            Generate Starter Plan
          </button>
        )}
      </div>

      {/* Milestones */}
      <section className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
          Milestones
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {wf.milestones.map((ms) => (
            <div
              key={ms.id}
              className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-3 flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#F4F3EF]">{ms.title}</div>
                  <div className="text-[11px] text-[#AAB7C8]">
                    Day {ms.target_day} · {ms.owner}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteMilestone(ms.id)}
                  className="text-[10px] text-[#AAB7C8] hover:text-red-300"
                >
                  ✕
                </button>
              </div>
              <select
                value={ms.status}
                onChange={(e) =>
                  onUpdateMilestone(ms.id, {
                    status: e.target.value as 'upcoming' | 'at_risk' | 'completed',
                  })
                }
                className="rounded border border-[#AAB7C8]/30 bg-[#080F1D] px-2 py-1 text-[11px] text-[#F4F3EF]"
              >
                <option value="upcoming">Upcoming</option>
                <option value="at_risk">At Risk</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!msTitle.trim()) return;
            await onAddMilestone({
              title: msTitle.trim(),
              target_day: Number(msDay) || 1,
              owner: msOwner.trim() || 'Producer',
            });
            setMsTitle('');
          }}
          className="flex flex-wrap gap-2 pt-2 border-t border-[#AAB7C8]/15"
        >
          <input
            type="text"
            value={msTitle}
            onChange={(e) => setMsTitle(e.target.value)}
            placeholder="Add milestone..."
            className="flex-1 min-w-[180px] rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
          />
          <input
            type="number"
            min="1"
            value={msDay}
            onChange={(e) => setMsDay(e.target.value)}
            className="w-20 rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-xs text-[#F4F3EF]"
            placeholder="Day"
          />
          <input
            type="text"
            value={msOwner}
            onChange={(e) => setMsOwner(e.target.value)}
            className="w-32 rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-xs text-[#F4F3EF]"
            placeholder="Owner"
          />
          <button
            type="submit"
            disabled={!msTitle.trim()}
            className="rounded border border-[#C8A96B] px-3 py-1.5 text-xs text-[#C8A96B] hover:bg-[#C8A96B]/15 disabled:opacity-50"
          >
            Add Milestone
          </button>
        </form>
      </section>

      {/* Tasks */}
      <section className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#AAB7C8]/15 pb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
            Production Tasks
          </h3>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPhaseFilter('all')}
              className={`px-2 py-1 text-[10px] uppercase border ${
                phaseFilter === 'all'
                  ? 'border-[#C8A96B] text-[#C8A96B] bg-[#C8A96B]/10'
                  : 'border-[#AAB7C8]/25 text-[#AAB7C8]'
              }`}
            >
              All
            </button>
            {WORKFLOW_PHASES.map((ph) => (
              <button
                key={ph}
                type="button"
                onClick={() => setPhaseFilter(ph)}
                className={`px-2 py-1 text-[10px] uppercase border ${
                  phaseFilter === ph
                    ? 'border-[#C8A96B] text-[#C8A96B] bg-[#C8A96B]/10'
                    : 'border-[#AAB7C8]/25 text-[#AAB7C8]'
                }`}
              >
                {PHASE_LABEL[ph]}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!taskTitle.trim()) return;
            await onAddTask({
              title: taskTitle.trim(),
              description: '',
              phase: taskPhase,
              status: 'todo',
              priority: taskPriority,
              assignee: taskAssignee.trim() || 'Unassigned',
              due_day: Number(taskDueDay) || 1,
            });
            setTaskTitle('');
          }}
          className="grid grid-cols-1 gap-2 md:grid-cols-6"
        >
          <input
            type="text"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="New task title..."
            className="md:col-span-2 rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
          />
          <select
            value={taskPhase}
            onChange={(e) => setTaskPhase(e.target.value as WorkflowPhase)}
            className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-xs text-[#F4F3EF]"
          >
            {WORKFLOW_PHASES.map((p) => (
              <option key={p} value={p}>
                {PHASE_LABEL[p]}
              </option>
            ))}
          </select>
          <select
            value={taskPriority}
            onChange={(e) => setTaskPriority(e.target.value as WorkflowPriority)}
            className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-xs text-[#F4F3EF]"
          >
            {WORKFLOW_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={taskAssignee}
              onChange={(e) => setTaskAssignee(e.target.value)}
              placeholder="Assignee"
              className="flex-1 min-w-0 rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-xs text-[#F4F3EF]"
            />
            <input
              type="number"
              min="1"
              value={taskDueDay}
              onChange={(e) => setTaskDueDay(e.target.value)}
              className="w-14 rounded border border-[#AAB7C8]/30 bg-[#101827] px-1.5 py-1.5 text-xs text-[#F4F3EF]"
            />
          </div>
          <button
            type="submit"
            disabled={!taskTitle.trim()}
            className="rounded bg-[#C8A96B] px-3 py-1.5 text-xs font-semibold text-[#030509] disabled:opacity-50"
          >
            Add Task
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#AAB7C8]/20 text-left text-[11px] uppercase tracking-wider text-[#AAB7C8]">
                <th className="py-2 pr-3">Task</th>
                <th className="py-2 pr-3">Phase</th>
                <th className="py-2 pr-3">Priority</th>
                <th className="py-2 pr-3">Assignee</th>
                <th className="py-2 pr-3">Due</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleTasks.map((t) => (
                <tr key={t.id} className="border-b border-[#AAB7C8]/10">
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-[#F4F3EF]">{t.title}</div>
                    {t.description && <div className="text-[11px] text-[#AAB7C8]">{t.description}</div>}
                    {t.linked_shot_ref && (
                      <div className="text-[10px] font-mono text-[#C8A96B]">Shot: {t.linked_shot_ref}</div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-[#D9E0E8] whitespace-nowrap">{PHASE_LABEL[t.phase]}</td>
                  <td className={`py-2.5 pr-3 uppercase text-[10px] font-semibold ${PRIORITY_COLOR[t.priority]}`}>
                    {t.priority}
                  </td>
                  <td className="py-2.5 pr-3 text-[#D9E0E8] whitespace-nowrap">{t.assignee}</td>
                  <td className="py-2.5 pr-3 text-[#AAB7C8] tabular-nums whitespace-nowrap">Day {t.due_day}</td>
                  <td className="py-2.5 pr-3">
                    <select
                      value={t.status}
                      onChange={(e) =>
                        onUpdateTask(t.id, { status: e.target.value as WorkflowTaskStatus })
                      }
                      className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-[11px] text-[#F4F3EF]"
                    >
                      {WORKFLOW_TASK_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteTask(t.id)}
                      className="text-[11px] text-red-300 hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {visibleTasks.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#AAB7C8]">
                    No tasks match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Comments & Revisions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
            Team Feedback &amp; Notes
          </h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!commentText.trim()) return;
              await onAddComment({
                author: commentAuthor.trim() || 'Producer',
                entity_type: 'project',
                entity_ref: commentRef.trim() || 'Project',
                text: commentText.trim(),
              });
              setCommentText('');
            }}
            className="space-y-2"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder="Author"
                className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
              />
              <input
                type="text"
                value={commentRef}
                onChange={(e) => setCommentRef(e.target.value)}
                placeholder="Ref (e.g. S01/Sh02)"
                className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Leave a production note..."
                className="flex-1 rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="rounded border border-[#C8A96B] px-3 py-1.5 text-xs text-[#C8A96B] disabled:opacity-50"
              >
                Post
              </button>
            </div>
          </form>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {wf.comments.map((c) => (
              <div key={c.id} className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2.5 text-xs">
                <div className="flex justify-between text-[10px] text-[#AAB7C8] mb-1">
                  <span className="text-[#C8A96B] font-semibold">
                    {c.author} · {c.entity_ref}
                  </span>
                  <span>{new Date(c.created_at).toLocaleString()}</span>
                </div>
                <p className="text-[#F4F3EF]">{c.text}</p>
              </div>
            ))}
            {wf.comments.length === 0 && (
              <p className="text-xs text-[#AAB7C8]">No notes posted yet.</p>
            )}
          </div>
        </section>

        <section className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
            Revision &amp; Activity History
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {wf.revisions.map((r) => (
              <div key={r.id} className="rounded border border-[#AAB7C8]/15 bg-[#101827] px-3 py-2 text-xs">
                <div className="flex justify-between gap-2 text-[10px] text-[#AAB7C8]">
                  <span className="uppercase text-[#C8A96B] font-semibold">
                    {r.category} · {r.actor}
                  </span>
                  <span>{new Date(r.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="text-[#D9E0E8] mt-0.5">{r.summary}</div>
              </div>
            ))}
            {wf.revisions.length === 0 && (
              <p className="text-xs text-[#AAB7C8]">
                Activity entries appear automatically as workflow tasks, agent proposals, and video jobs change.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
