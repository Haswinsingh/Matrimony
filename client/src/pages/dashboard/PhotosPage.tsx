import { AxiosError } from 'axios';
import { ArrowDown, ArrowUp, ImagePlus, Star, Trash2 } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { api } from '../../services/api';

interface PhotoItem {
  url: string;
  publicId: string;
  isPrimary: boolean;
}

export function PhotosPage() {
  const { t } = useTranslation();
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadPhotos = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/profiles/me');
      setPhotos(res.data.data.photos ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPhotos();
  }, []);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setToast({ type: 'error', text: t('reg.errImageType') });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast({ type: 'error', text: t('reg.errFileSize') });
      return;
    }

    const formData = new FormData();
    formData.append('photo', file);
    setUploading(true);
    try {
      const res = await api.post('/registration/upload-photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPhotos(res.data.data.photos ?? []);
      setToast({ type: 'success', text: t('reg.photoUploaded') });
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setToast({
        type: 'error',
        text: axiosErr.response?.data?.message ?? t('common.errorDescription'),
      });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const reorder = async (orderedIds: string[]) => {
    try {
      const res = await api.patch('/registration/reorder-photos', { publicIds: orderedIds });
      setPhotos(res.data.data.photos ?? []);
      setToast({ type: 'success', text: t('dash.photos.reordered') });
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    }
  };

  const handleSetPrimary = async (publicId: string) => {
    const ordered = [publicId, ...photos.filter((p) => p.publicId !== publicId).map((p) => p.publicId)];
    await reorder(ordered);
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= photos.length) return;
    const copy = [...photos];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await reorder(copy.map((p) => p.publicId));
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await api.delete(`/registration/photo/${encodeURIComponent(deleteTarget)}`);
      setPhotos(res.data.data.photos ?? []);
      setToast({ type: 'success', text: t('dash.photos.deleted') });
    } catch {
      setToast({ type: 'error', text: t('common.errorDescription') });
    } finally {
      setDeleteTarget(null);
    }
  };

  if (loading) return <LoadingSkeleton count={3} />;
  if (error) return <ErrorState onRetry={() => void loadPhotos()} />;

  return (
    <div className="glass-panel rounded-[26px] p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
            {t('dash.nav.photos')}
          </h1>
          <p className="text-sm text-[#77717D] mt-1">{t('reg.photoHint')}</p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-gradient-to-r from-[#8B2452] to-[#A63366] hover:from-[#6D193F] hover:to-[#8B2452] text-white text-sm font-semibold shadow-sm cursor-pointer transition-all">
          <ImagePlus className="w-4 h-4" />
          <span>{uploading ? t('common.loading') : t('reg.uploadPhoto')}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleUpload(e)}
            className="hidden"
          />
        </label>
      </div>

      {photos.length === 0 ? (
        <EmptyState title={t('dash.photos.emptyTitle')} description={t('reg.photoHint')} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {photos.map((photo, idx) => (
            <div
              key={photo.publicId}
              className="rounded-2xl overflow-hidden glass-card glass-card-hover"
            >
              <img
                src={photo.url}
                alt={`Member ${idx + 1}`}
                className="w-full h-48 object-cover"
              />
              <div className="p-3.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#8B2452]">
                  {photo.isPrimary ? t('reg.primaryPhoto') : `#${idx + 1}`}
                </span>
                <div className="flex items-center gap-1">
                  {!photo.isPrimary && (
                    <button
                      type="button"
                      onClick={() => void handleSetPrimary(photo.publicId)}
                      title={t('dash.photos.setPrimary')}
                      className="p-1.5 rounded-lg hover:bg-[#D9A441]/20 text-[#8B2452] cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleMove(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg hover:bg-white/80 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleMove(idx, 1)}
                    disabled={idx === photos.length - 1}
                    className="p-1.5 rounded-lg hover:bg-white/80 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(photo.publicId)}
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={t('dash.photos.deleteTitle')}
        description={t('dash.photos.deleteConfirm')}
        confirmLabel={t('dash.confirm')}
        cancelLabel={t('dash.cancel')}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
