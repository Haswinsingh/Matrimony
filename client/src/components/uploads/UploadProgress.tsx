export function UploadProgress({ progress }: { progress: number }) {
  if (progress <= 0 || progress >= 100) return null;

  return (
    <div className="w-full space-y-1.5 glass-subtle rounded-xl p-3">
      <div className="flex justify-between text-xs text-[#8B2452] font-semibold">
        <span>Uploading...</span>
        <span>{progress}%</span>
      </div>
      <div className="w-full h-2 rounded-full bg-[#8B2452]/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#8B2452] to-[#D9A441] transition-all duration-200 rounded-full"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
