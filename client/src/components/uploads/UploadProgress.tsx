export function UploadProgress({ progress }: { progress: number }) {
  if (progress <= 0 || progress >= 100) return null;

  return (
    <div className="w-full space-y-1">
      <div className="flex justify-between text-xs text-[#6B1D2F] font-medium">
        <span>Uploading...</span>
        <span>{progress}%</span>
      </div>
      <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
        <div
          className="h-full bg-[#6B1D2F] transition-all duration-200"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
