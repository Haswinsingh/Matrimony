import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface StepProgressProps {
  currentStep: number;
  maxReachedStep: number;
  completion: number;
  onSelectStep: (step: number) => void;
}

export function StepProgress({
  currentStep,
  maxReachedStep,
  completion,
  onSelectStep,
}: StepProgressProps) {
  const { t } = useTranslation();

  const steps = [
    t('reg.steps.s1'),
    t('reg.steps.s2'),
    t('reg.steps.s3'),
    t('reg.steps.s4'),
    t('reg.steps.s5'),
    t('reg.steps.s6'),
    t('reg.steps.s7'),
    t('reg.steps.s8'),
  ];

  return (
    <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-4 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-serif font-bold text-[#6B1D2F]">
          {t('reg.stepOf', { current: currentStep, total: steps.length })} —{' '}
          {steps[currentStep - 1]}
        </span>
        <span className="text-xs font-semibold text-[#6B1D2F] bg-[#FAF6F0] px-3 py-1 rounded-full border border-[#D4AF37]/40">
          {t('reg.completionLabel', { percent: completion })}
        </span>
      </div>

      <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#6B1D2F] to-[#D4AF37] transition-all duration-300"
          style={{ width: `${completion}%` }}
        />
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
        {steps.map((label, idx) => {
          const stepNum = idx + 1;
          const isActive = stepNum === currentStep;
          const isCompleted = stepNum < currentStep;
          const isClickable = stepNum <= maxReachedStep;

          return (
            <button
              key={label}
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && onSelectStep(stepNum)}
              className={`flex flex-col items-center gap-1 p-2 rounded-xl text-center transition-colors ${
                isActive
                  ? 'bg-[#6B1D2F] text-white'
                  : isCompleted
                    ? 'bg-[#FAF6F0] text-[#6B1D2F] border border-[#D4AF37]/50 hover:bg-[#D4AF37]/15 cursor-pointer'
                    : isClickable
                      ? 'bg-stone-50 text-[#221F1F]/80 hover:bg-stone-100 cursor-pointer'
                      : 'bg-stone-50 text-stone-400 cursor-not-allowed'
              }`}
            >
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border border-current/30">
                {isCompleted ? <Check className="w-3.5 h-3.5" /> : stepNum}
              </span>
              <span className="text-[11px] font-medium leading-tight hidden sm:block">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
