interface SectionHeadingProps {
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
}

export function SectionHeading({
  title,
  subtitle,
  align = 'center',
}: SectionHeadingProps) {
  const alignment = align === 'center' ? 'text-center mx-auto' : 'text-left';

  return (
    <div className={`max-w-2xl space-y-2 ${alignment}`}>
      <div
        className={`h-1 w-12 rounded-full bg-[#D4AF37] ${
          align === 'center' ? 'mx-auto' : ''
        }`}
      />
      <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#6B1D2F]">
        {title}
      </h2>
      {subtitle && (
        <p className="text-sm sm:text-base text-[#221F1F]/70">{subtitle}</p>
      )}
    </div>
  );
}
