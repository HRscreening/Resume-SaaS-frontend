import type { ProcessingStep, StepState } from "../flow";

const MARK: Record<StepState, string> = { done: "✓", active: "…", waiting: "·", unavailable: "!" };
const TONE: Record<StepState, string> = {
  done: "text-[#0F0F0F]",
  active: "font-medium text-[#C85A17]",
  waiting: "text-[#A3A3A3]",
  unavailable: "text-amber-800",
};

function sourceNote(someUnavailable: boolean, state: StepState): string | null {
  if (!someUnavailable) return null;
  if (state === "unavailable") return "Our sources are unavailable right now";
  return "Some sources unavailable, results from the others";
}

export function ProcessingSteps({ steps }: { steps: ProcessingStep[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step) => {
        const note = sourceNote(!!step.someUnavailable, step.state);
        return (
          <li key={step.label} data-state={step.state} className={`flex items-start gap-3 text-sm ${TONE[step.state]}`}>
            <span aria-hidden className="mt-0.5 w-4 text-center">{MARK[step.state]}</span>
            <span>
              {step.label}
              {note && <span className="block text-xs text-amber-800">{note}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
