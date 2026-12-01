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
    <div className={`max-w-2xl space-y-2.5 ${alignment}`}>
      <div
        className={`h-1 w-14 rounded-full bg-gradient-to-r from-[#8B2452] via-[#C46A8B] to-[#D9A441] ${align === 'center' ? 'mx-auto' : ''
          }`}
      />
      <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#8B2452] tracking-tight">
        {title}
      </h2>
      {subtitle && (
        <p className="text-sm sm:text-base text-[#77717D] leading-relaxed">{subtitle}</p>
      )}
    </div>
  );
}
