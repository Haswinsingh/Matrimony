import { EmptyState } from '../../components/ui/EmptyState';

export function DashboardSectionEmptyPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-serif font-bold text-[#6B1D2F]">{title}</h1>
      <EmptyState title={title} description={description} />
    </div>
  );
}
