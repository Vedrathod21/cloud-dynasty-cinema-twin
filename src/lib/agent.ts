import {
  type AgentFinding,
  type AgentReport,
  type ProductionProject,
  roundPy,
} from './models.js';

export class CinemaTwinAgent {
  project: ProductionProject;
  findings: AgentFinding[] = [];
  recommendations: string[] = [];
  priorityShots: string[] = [];

  constructor(project: ProductionProject) {
    this.project = project;
  }

  runFullAnalysis(): AgentReport {
    this.findings = [];
    this.recommendations = [];
    this.priorityShots = [];

    this.analyzeDifficulty();
    this.analyzeContinuity();
    this.analyzeBudgetEfficiency();
    this.analyzeTimelineRisk();
    this.generatePriorityQueue();
    const summary = this.executiveSummary();

    return {
      brand: 'Cloud Dynasty · Cinema Twin',
      project_title: this.project.title,
      executive_summary: summary,
      findings: this.findings,
      recommendations: this.recommendations,
      priority_generation_order: this.priorityShots,
      overall_risk_level: this.riskLevel(),
      confidence: 0.78,
    };
  }

  private analyzeDifficulty(): void {
    const scores: number[] = [];
    const extreme: string[] = [];
    for (const sc of this.project.scenes) {
      for (const sh of sc.shots) {
        scores.push(sh.difficulty_score);
        if (sh.difficulty_score >= 75) {
          extreme.push(
            `Scene ${sc.number} / Shot ${sh.shot_number}: ${sh.description.slice(0, 60)}`,
          );
        }
      }
    }
    if (scores.length > 0) {
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      this.findings.push({
        area: 'Shot Difficulty',
        metric: 'average_difficulty',
        value: roundPy(avg, 1),
        detail: `${extreme.length} extreme-difficulty shots detected.`,
      });
      if (avg > 55) {
        this.recommendations.push(
          'Average shot difficulty is elevated. Consider reducing VFX density or splitting extreme shots into multi-pass generations.',
        );
      }
      if (extreme.length > 0) {
        this.recommendations.push(
          'Prioritize character & lighting lock for extreme shots before full generation.',
        );
      }
    }
  }

  private analyzeContinuity(): void {
    const highRisk: Array<{ scene: number; shot: number; risk: number; desc: string }> = [];
    for (const sc of this.project.scenes) {
      for (const sh of sc.shots) {
        if (sh.continuity_risk >= 0.45) {
          highRisk.push({
            scene: sc.number,
            shot: sh.shot_number,
            risk: sh.continuity_risk,
            desc: sh.description.slice(0, 50),
          });
        }
      }
    }
    this.findings.push({
      area: 'Continuity',
      metric: 'high_risk_shots',
      value: highRisk.length,
      detail: highRisk.slice(0, 5),
    });
    if (highRisk.length > 0) {
      this.recommendations.push(
        `${highRisk.length} shots carry elevated continuity risk. Establish a locked character bible and prop bible before generation.`,
      );
      this.recommendations.push(
        'Use seed consistency + reference image anchoring for multi-character shots.',
      );
    }
    if (this.project.overall_continuity_risk > 0.35) {
      this.recommendations.push(
        'Overall continuity risk is material. Schedule an explicit continuity pass after first generation wave.',
      );
    }
  }

  private analyzeBudgetEfficiency(): void {
    const totalCompute = this.project.budget_lines
      .filter((b) => b.is_ai_compute)
      .reduce((acc, b) => acc + b.total, 0);
    const total = this.project.total_budget || 1;
    const pct = (totalCompute / total) * 100;
    this.findings.push({
      area: 'Budget',
      metric: 'ai_compute_pct',
      value: roundPy(pct, 1),
      detail: `AI compute share of total budget: ${pct.toFixed(1)}%`,
    });
    if (pct > 55) {
      this.recommendations.push(
        'AI compute dominates the budget. Consider lower resolution previews for first pass, then selective 4K upscale only on hero shots.',
      );
    }
    if (this.project.ai_model_tier === 'ultra' && this.project.overall_difficulty < 50) {
      this.recommendations.push(
        "Project difficulty does not justify 'ultra' tier for all shots. Route low-complexity shots to 'standard' or 'pro' to reduce cost.",
      );
    }
  }

  private analyzeTimelineRisk(): void {
    const genPhase = this.project.timeline.find((t) => t.name.includes('Generative'));
    if (genPhase && genPhase.duration_days > 14) {
      this.recommendations.push(
        'Generative production window exceeds 14 calendar days. Increase parallel GPU capacity or reduce shot count / complexity.',
      );
    }
    this.findings.push({
      area: 'Timeline',
      metric: 'total_estimated_days',
      value: this.project.total_estimated_days,
      detail: `End-to-end calendar estimate: ${this.project.total_estimated_days.toFixed(1)} days`,
    });
  }

  private generatePriorityQueue(): void {
    const candidates: Array<{
      priority: number;
      scNum: number;
      shNum: number;
      sid: string;
      desc: string;
    }> = [];

    for (const sc of this.project.scenes) {
      for (const sh of sc.shots) {
        let priority = sh.continuity_risk * 40 + sh.difficulty_score * 0.4;
        if (sh.has_dialogue) priority += 8;
        if (sc.number <= 2) priority += 10;
        candidates.push({
          priority,
          scNum: sc.number,
          shNum: sh.shot_number,
          sid: sh.id,
          desc: sh.description.slice(0, 40),
        });
      }
    }

    candidates.sort((a, b) => b.priority - a.priority);
    this.priorityShots = candidates.slice(0, 12).map((c) => {
      const scStr = String(c.scNum).padStart(2, '0');
      const shStr = String(c.shNum).padStart(2, '0');
      return `S${scStr}/Sh${shStr} [${c.sid}] ${c.desc}`;
    });
  }

  riskLevel(): 'LOW' | 'MODERATE' | 'HIGH' {
    const r = this.project.overall_continuity_risk;
    const d = this.project.overall_difficulty;
    if (r > 0.45 || d > 70) return 'HIGH';
    if (r > 0.28 || d > 50) return 'MODERATE';
    return 'LOW';
  }

  private executiveSummary(): string {
    const risk = this.riskLevel();
    const { title, genre, target_runtime_min, total_budget, total_gpu_hours, total_estimated_days } =
      this.project;
    const formattedBudget = Math.round(total_budget).toLocaleString('en-US');

    let voice =
      `Cloud Dynasty Cinema Twin has simulated production of «${title}» ` +
      `(${genre}, ~${target_runtime_min.toFixed(0)} min). ` +
      `Estimated total budget: $${formattedBudget} USD · ` +
      `Compute load: ${total_gpu_hours.toFixed(1)} GPU-hours · ` +
      `Calendar: ${total_estimated_days.toFixed(1)} days. ` +
      `Overall production risk: ${risk}. `;

    if (risk === 'HIGH') {
      voice +=
        'Significant continuity and complexity pressure detected. Lock character and lighting references before committing full generation budget.';
    } else if (risk === 'MODERATE') {
      voice +=
        'Moderate risk profile. Proceed with staged generation and mandatory continuity checkpoints after wave-1.';
    } else {
      voice +=
        'Favorable risk profile. Standard generation pipeline with light continuity oversight is sufficient.';
    }
    return voice;
  }

  answer(question: string): string {
    const q = question.toLowerCase();
    if (this.priorityShots.length === 0) {
      this.generatePriorityQueue();
    }
    if (q.includes('budget')) {
      return `Total estimated budget is $${this.project.total_budget.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}. AI compute share is detailed in the budget sheet.`;
    }
    if (q.includes('risk') || q.includes('continuity')) {
      return `Overall continuity risk score is ${this.project.overall_continuity_risk.toFixed(2)}. Risk level: ${this.riskLevel()}.`;
    }
    if (q.includes('time') || q.includes('schedule') || q.includes('day')) {
      return `End-to-end estimated duration is ${this.project.total_estimated_days.toFixed(1)} days.`;
    }
    if (q.includes('gpu') || q.includes('compute')) {
      return `Total GPU-hours estimated: ${this.project.total_gpu_hours.toFixed(2)}.`;
    }
    if (q.includes('priority') || q.includes('order')) {
      return 'Priority generation order (top 5):\n' + this.priorityShots.slice(0, 5).join('\n');
    }
    return 'I am the Cinema Twin agent. Ask about budget, risk, continuity, timeline, GPU hours or generation priority.';
  }
}
