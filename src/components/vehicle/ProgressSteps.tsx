import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const STEPS = [
  { num: 1, label: "Daftar" },
  { num: 2, label: "Bayar" },
  { num: 3, label: "e-TBPKP" },
  { num: 4, label: "Kirim" },
];

export function ProgressSteps({
  currentStep,
  isLunas,
}: {
  currentStep: number;
  isLunas: boolean;
}) {
  return (
    <div className="rounded-xl bg-signal-bg p-3 border border-signal-line">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-signal-inkSoft">
          Progres Pengesahan Tahunan
        </span>
        <span className="font-mono text-[11px] font-bold text-signal-blue-700">
          Langkah {currentStep}/4
        </span>
      </div>
      <div className="flex items-center justify-between">
        {STEPS.map((step, index) => {
          const isDone = isLunas ? step.num <= currentStep : step.num < currentStep;
          const isActive = !isDone && step.num === currentStep;
          return (
            <div key={step.num} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors",
                    isDone && "bg-signal-success-600 text-white",
                    isActive && "bg-signal-blue-700 text-white ring-4 ring-signal-blue-100",
                    !isDone && !isActive && "bg-white border border-signal-line text-signal-inkFaint"
                  )}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step.num}
                </div>
                <span
                  className={cn(
                    "mt-1 text-[10px] font-semibold",
                    isDone && "text-signal-success-600",
                    isActive && "text-signal-blue-700",
                    !isDone && !isActive && "text-signal-inkFaint"
                  )}
                >
                  {step.label}
                </span>
              </div>
              {index < STEPS.length - 1 && (
                <div
                  className={cn(
                    "mx-1 mb-4 h-0.5 flex-1",
                    isDone ? "bg-signal-success-600" : "bg-signal-line"
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
