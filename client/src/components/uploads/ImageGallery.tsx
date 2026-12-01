import { Trash2 } from 'lucide-react';

export interface GalleryImageItem {
  id: string;
  url: string;
  caption?: string;
}

export function ImageGallery({
  images,
  onDelete,
}: {
  images: GalleryImageItem[];
  onDelete?: (id: string) => void;
}) {
  if (images.length === 0) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
      {images.map((img) => (
        <div
          key={img.id}
          className="relative rounded-2xl overflow-hidden glass-card glass-card-hover"
        >
          <img src={img.url} alt={img.caption ?? 'Gallery'} className="w-full h-44 object-cover" />
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(img.id)}
              aria-label="Delete image"
              className="absolute top-2.5 right-2.5 p-2 rounded-xl bg-white/85 backdrop-blur-md text-red-600 shadow-sm hover:bg-white cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
