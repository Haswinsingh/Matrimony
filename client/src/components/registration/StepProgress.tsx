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
    <div className="glass-panel rounded-[26px] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-serif text-lg font-bold text-[#8B2452]">
          {t('reg.stepOf', { current: currentStep, total: steps.length })} —{' '}
          {steps[currentStep - 1]}
        </span>
        <span className="text-xs font-semibold text-[#8B2452] bg-[#8B2452]/10 px-3.5 py-1 rounded-full border border-[#8B2452]/20">
          {t('reg.completionLabel', { percent: completion })}
        </span>
      </div>

      <div className="w-full h-2.5 rounded-full bg-[#8B2452]/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#8B2452] via-[#C46A8B] to-[#D9A441] transition-all duration-300 rounded-full"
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
              className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl text-center transition-all ${
                isActive
                  ? 'bg-gradient-to-br from-[#8B2452] to-[#A63366] text-white shadow-sm'
                  : isCompleted
                    ? 'glass-subtle text-[#8B2452] border-[#D9A441]/45 hover:bg-white/80 cursor-pointer'
                    : isClickable
                      ? 'bg-white/40 text-[#25212A]/80 hover:bg-white/75 cursor-pointer'
                      : 'bg-white/25 text-[#77717D]/55 cursor-not-allowed'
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
