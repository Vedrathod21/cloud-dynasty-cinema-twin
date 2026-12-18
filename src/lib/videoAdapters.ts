import type {
  AspectRatio,
  ProductionProject,
  VideoJob,
  VideoProviderStatus,
} from '../shared/schema.js';
import { newId, roundPy } from './models.js';
import { buildStoryboardReport } from './storyboardEngine.js';
import { recordRevision } from './workflowEngine.js';

export interface VideoProviderAdapter {
  status: () => VideoProviderStatus;
  submit: (job: VideoJob) => Promise<{
    status: VideoJob['status'];
    provider_job_id?: string;
    output_url?: string;
    error_message?: string;
    metadata?: Record<string, unknown>;
  }>;
}

const ADAPTERS: VideoProviderAdapter[] = [
  {
    status: () => ({
      id: 'prompt_package',
      label: 'Prompt & Spec Package (Dry-Run)',
      kind: 'planner',
      env_var: null,
      configured: true,
      requires_paid_key: false,
      supported_resolutions: ['720p', '1080p', '4k'],
      cost_per_sec_usd: 0,
      notes: 'Queues structured prompt & camera metadata locally without calling an external video renderer.',
    }),
    submit: async (job) => ({
      status: 'queued',
      provider_job_id: `dryrun_${job.id}`,
      metadata: {
        mode: 'dry_run_package',
        note: 'Prepared for external or future video rendering. No video file has been generated.',
      },
    }),
  },
  {
    status: () => ({
      id: 'gemini_omni_1_2',
      label: 'Gemini Omni Flash Video (gemini-omni-1.2-flash)',
      kind: 'gemini_video',
      env_var: 'GEMINI_API_KEY',
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      requires_paid_key: true,
      supported_resolutions: ['720p', '1080p'],
      cost_per_sec_usd: 0.35,
      notes: 'Requires a billing-enabled GEMINI_API_KEY in Settings > Secrets. Adapter hook ready; live dispatch disabled until paid model flow is approved.',
    }),
    submit: async () => {
      if (!process.env.GEMINI_API_KEY?.trim()) {
        return {
          status: 'failed',
          error_message: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        };
      }
      return {
        status: 'failed',
        error_message:
          'Live Gemini video rendering requires enabling the paid model flow and explicit spend approval. Use Prompt Package mode or attach an externally rendered video URL.',
      };
    },
  },
  {
    status: () => ({
      id: 'external_http',
      label: 'External Provider Adapter (Webhook / REST)',
      kind: 'external_http',
      env_var: 'VIDEO_PROVIDER_ENDPOINT',
      configured: Boolean(
        process.env.VIDEO_PROVIDER_ENDPOINT?.trim() && process.env.VIDEO_PROVIDER_API_KEY?.trim(),
      ),
      requires_paid_key: false,
      supported_resolutions: ['720p', '1080p', '4k'],
      cost_per_sec_usd: 0.25,
      notes: 'Connect any compatible video API (Runway, Kling, Pika, Sora, custom worker) via VIDEO_PROVIDER_ENDPOINT and VIDEO_PROVIDER_API_KEY in Settings > Secrets.',
    }),
    submit: async (job) => {
      const endpoint = process.env.VIDEO_PROVIDER_ENDPOINT?.trim();
      const apiKey = process.env.VIDEO_PROVIDER_API_KEY?.trim();
      if (!endpoint || !apiKey) {
        return {
          status: 'failed',
          error_message:
            'External video adapter is not configured. Set VIDEO_PROVIDER_ENDPOINT and VIDEO_PROVIDER_API_KEY in Settings > Secrets.',
        };
      }
      let parsed: URL;
      try {
        parsed = new URL(endpoint);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          throw new Error('Unsupported protocol');
        }
        const host = parsed.hostname.toLowerCase();
        if (
          host === 'localhost' ||
          host === '127.0.0.1' ||
          host === '0.0.0.0' ||
          host === '169.254.169.254' ||
          host.startsWith('10.') ||
          host.startsWith('192.168.') ||
          /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
        ) {
          return {
            status: 'failed',
            error_message: 'Blocked private or loopback VIDEO_PROVIDER_ENDPOINT address.',
          };
        }
      } catch {
        return {
          status: 'failed',
          error_message: 'VIDEO_PROVIDER_ENDPOINT must be a valid public http(s) URL.',
        };
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000);
      try {
        const res = await fetch(parsed.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            job_id: job.id,
            shot_ref: job.shot_ref,
            prompt: job.prompt,
            reference_urls: job.reference_urls,
            duration_sec: job.duration_sec,
            aspect_ratio: job.aspect_ratio,
            resolution: job.resolution,
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          return {
            status: 'failed',
            error_message: `External provider responded with HTTP ${res.status}.`,
          };
        }
        const data = (await res.json().catch(() => ({}))) as {
          job_id?: string;
          output_url?: string;
          status?: string;
        };
        const safeOutput =
          typeof data.output_url === 'string' && /^https?:\/\//i.test(data.output_url)
            ? data.output_url
            : undefined;
        return {
          status: safeOutput ? 'completed' : 'submitted',
          provider_job_id: typeof data.job_id === 'string' ? data.job_id.slice(0, 200) : undefined,
          output_url: safeOutput,
          metadata: { provider_status: data.status ?? 'accepted' },
        };
      } catch (err) {
        return {
          status: 'failed',
          error_message:
            err instanceof Error ? `External provider call failed: ${err.message}` : 'External provider call failed.',
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  },
];

export function listVideoProviders(): VideoProviderStatus[] {
  return ADAPTERS.map((a) => a.status());
}

export function getVideoAdapter(providerId: string): VideoProviderAdapter | undefined {
  return ADAPTERS.find((a) => a.status().id === providerId);
}

export function ensureVideoJobs(project: ProductionProject): VideoJob[] {
  if (!project.video_jobs) {
    project.video_jobs = [];
  }
  return project.video_jobs;
}

export async function createAndSubmitVideoJob(
  project: ProductionProject,
  input: {
    scene_id: string;
    shot_id: string;
    provider_id: string;
    prompt?: string;
    reference_urls?: string[];
    aspect_ratio?: AspectRatio;
    resolution?: '720p' | '1080p' | '4k';
  },
): Promise<VideoJob> {
  const scene = project.scenes.find((s) => s.id === input.scene_id);
  if (!scene) throw new Error('Scene not found');
  const shot = scene.shots.find((sh) => sh.id === input.shot_id);
  if (!shot) throw new Error('Shot not found');

  const adapter = getVideoAdapter(input.provider_id);
  if (!adapter) throw new Error(`Unknown video provider "${input.provider_id}"`);
  const providerStatus = adapter.status();

  const sb = buildStoryboardReport(project);
  const frame = sb.frames.find((f) => f.shot_id === shot.id);
  const prompt = (input.prompt?.trim() || frame?.visual_prompt || shot.description).slice(0, 3000);
  const refUrls =
    input.reference_urls && input.reference_urls.length > 0
      ? input.reference_urls
      : frame?.reference_url
        ? [frame.reference_url]
        : [];

  const jobs = ensureVideoJobs(project);
  const existingForShot = jobs.filter((j) => j.shot_id === shot.id);
  const nextVersion = existingForShot.reduce((max, j) => Math.max(max, j.version), 0) + 1;
  const now = new Date().toISOString();
  const shotRef = `S${String(scene.number).padStart(2, '0')}/Sh${String(shot.shot_number).padStart(2, '0')}`;

  const job: VideoJob = {
    id: newId('vid_'),
    scene_id: scene.id,
    shot_id: shot.id,
    shot_ref: shotRef,
    provider_id: providerStatus.id,
    prompt,
    reference_urls: refUrls,
    duration_sec: shot.duration_sec,
    aspect_ratio: input.aspect_ratio ?? frame?.aspect_ratio ?? '2.39:1',
    resolution: input.resolution ?? (project.resolution as '720p' | '1080p' | '4k') ?? '1080p',
    status: 'queued',
    version: nextVersion,
    retry_count: 0,
    estimated_cost_usd: roundPy(shot.duration_sec * providerStatus.cost_per_sec_usd, 2),
    actual_cost_usd: 0,
    created_at: now,
    updated_at: now,
    metadata: { provider_label: providerStatus.label },
  };

  const result = await adapter.submit(job);
  job.status = result.status;
  job.provider_job_id = result.provider_job_id;
  job.output_url = result.output_url;
  job.error_message = result.error_message;
  if (result.metadata) {
    job.metadata = { ...job.metadata, ...result.metadata };
  }
  job.updated_at = new Date().toISOString();

  jobs.unshift(job);
  recordRevision(
    project,
    'Video Pipeline',
    'video',
    `Created v${job.version} video job for ${shotRef} via ${providerStatus.label} (${job.status}).`,
  );
  return job;
}

export async function retryVideoJob(project: ProductionProject, jobId: string): Promise<VideoJob> {
  const jobs = ensureVideoJobs(project);
  const job = jobs.find((j) => j.id === jobId);
  if (!job) throw new Error('Video job not found');
  const adapter = getVideoAdapter(job.provider_id);
  if (!adapter) throw new Error(`Unknown video provider "${job.provider_id}"`);

  job.retry_count += 1;
  job.version += 1;
  job.error_message = undefined;
  job.updated_at = new Date().toISOString();

  const result = await adapter.submit(job);
  job.status = result.status;
  job.provider_job_id = result.provider_job_id ?? job.provider_job_id;
  job.output_url = result.output_url ?? job.output_url;
  job.error_message = result.error_message;
  if (result.metadata) {
    job.metadata = { ...job.metadata, ...result.metadata };
  }
  job.updated_at = new Date().toISOString();

  recordRevision(
    project,
    'Video Pipeline',
    'video',
    `Retried ${job.shot_ref} (v${job.version}, retry #${job.retry_count}) → ${job.status}.`,
  );
  return job;
}
