import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import type { PlanCopy } from "@/lib/i18n/plan";

/** Insights during a free trial: what they show, and where to accept billing to open them (ADR 0029, point 13). */
export function InsightsLocked({ title, copy }: { title: string; copy: PlanCopy["insights"] }) {
  return (
    <section className="flex flex-col gap-6" data-testid="insights-locked">
      <PageHeader title={title} />
      <EmptyState illustration="/illustrations/papers.webp" title={copy.title} body={copy.body} action={<ButtonLink href="/billing">{copy.action}</ButtonLink>} />
    </section>
  );
}
