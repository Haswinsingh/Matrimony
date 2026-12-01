import { UploadCloud } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { api } from '../../services/api';
import { UploadProgress } from './UploadProgress';

interface FileUploadProps {
  category: 'PROFILE_PHOTO' | 'GALLERY_PHOTO' | 'HOROSCOPE_DOC' | 'VERIFICATION_EVIDENCE';
  accept?: string;
  label: string;
  onUploaded: () => void;
  onError: (msg: string) => void;
}

export function FileUpload({
  category,
  accept = 'image/jpeg,image/png,image/webp',
  label,
  onUploaded,
  onError,
}: FileUploadProps) {
  const [progress, setProgress] = useState(0);

  const handleChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onError('File size must be under 5 MB');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);

    try {
      setProgress(15);
      await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });
      setProgress(100);
      onUploaded();
    } catch {
      onError('Upload failed');
    } finally {
      setTimeout(() => setProgress(0), 600);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <label className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl glass-subtle border-2 border-dashed border-[#8B2452]/35 text-[#8B2452] text-sm font-semibold cursor-pointer hover:bg-white/80 hover:border-[#8B2452]/60 transition-all">
        <UploadCloud className="w-4 h-4" />
        <span>{label}</span>
        <input type="file" accept={accept} onChange={(e) => void handleChange(e)} className="hidden" />
      </label>
      <UploadProgress progress={progress} />
    </div>
  );
}
