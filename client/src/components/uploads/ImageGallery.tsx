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
          className="relative rounded-xl overflow-hidden border border-[#D4AF37]/30 bg-[#FAF6F0]"
        >
          <img src={img.url} alt={img.caption ?? 'Gallery'} className="w-full h-44 object-cover" />
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(img.id)}
              aria-label="Delete image"
              className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 text-red-600 shadow hover:bg-white cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
