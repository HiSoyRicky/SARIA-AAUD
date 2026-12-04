function StepPill({ n, active, done, label }) {
  let stepClasses = 'bg-gray-200 text-gray-700';

  if (done) {
    stepClasses = 'bg-green-600 text-white';
  }

  if (active) {
    stepClasses = 'bg-blue-600 text-white';
  }

  const labelClasses = active ? 'text-gray-900 font-semibold' : 'text-gray-600';

  return (
    <div className="flex items-center gap-2">
      <div
        className={[
          'h-7 w-7 rounded-full grid place-items-center text-xs font-bold',
          stepClasses,
        ].join(' ')}
      >
        {n}
      </div>

      <span className={['text-xs md:text-sm', labelClasses].join(' ')}>{label}</span>
    </div>
  );
}

export default function PrintWizardStepper({ steps, step }) {
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      {steps.map((label, index) => {
        const number = index + 1;
        const isLastStep = number === steps.length;

        return (
          <StepPill
            key={label}
            n={number}
            active={step === number}
            done={!isLastStep && step > number}
            label={label}
          />
        );
      })}
    </div>
  );
}
