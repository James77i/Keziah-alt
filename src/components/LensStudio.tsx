import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  FolderPlus,
  ImagePlus,
  Trash2,
  Upload
} from 'lucide-react';
import { SelectMenu } from './SelectMenu';
import { ImageWithFallback } from './ImageWithFallback';
import {
  LENS_SQL_SETUP,
  deleteAlbum,
  deletePhoto,
  fetchLensLibrary,
  sanitizeLensImageUrl,
  saveAlbum,
  savePhoto,
  slugifyAlbumId,
  uploadLensImage,
  type ManagedPhoto,
  type ManagedPhotoAlbum
} from '../lib/lens';

interface LensStudioProps {
  onStatusBanner: (banner: { text: string; isError: boolean }) => void;
}

export function LensStudio({ onStatusBanner }: LensStudioProps) {
  const [albums, setAlbums] = useState<ManagedPhotoAlbum[]>([]);
  const [photos, setPhotos] = useState<ManagedPhoto[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [needsSql, setNeedsSql] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  // Create category form
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCatTitle, setNewCatTitle] = useState('');
  const [newCatSubtitle, setNewCatSubtitle] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  // Upload photo form
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadAlt, setUploadAlt] = useState('');
  const [uploadUrl, setUploadUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    const res = await fetchLensLibrary();
    setAlbums(res.data.albums);
    setPhotos(res.data.photos);
    setNeedsSql(res.needsSql);
    setSelectedAlbumId((prev) =>
      prev && res.data.albums.some((a) => a.id === prev)
        ? prev
        : res.data.albums[0]?.id || ''
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLibrary();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadLibrary]);

  const activeAlbum = useMemo(
    () => albums.find((a) => a.id === selectedAlbumId) || albums[0] || null,
    [albums, selectedAlbumId]
  );

  const activePhotos = useMemo(
    () => (activeAlbum ? photos.filter((p) => p.album === activeAlbum.id) : []),
    [activeAlbum, photos]
  );

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = newCatTitle.trim();
    if (!cleanTitle) return;
    setSavingCat(true);
    const baseId = slugifyAlbumId(cleanTitle);
    const uniqueId = albums.some((a) => a.id === baseId)
      ? `${baseId}-${Date.now().toString(36).slice(-3)}`
      : baseId;

    const newAlbum: Omit<ManagedPhotoAlbum, 'count'> = {
      id: uniqueId,
      title: cleanTitle,
      subtitle: newCatSubtitle.trim() || 'Curated collection',
      cover: '',
      sort_order: albums.length
    };
    const res = await saveAlbum(newAlbum);
    setSavingCat(false);
    if (!res.ok) {
      onStatusBanner({ text: res.error || 'Could not create category.', isError: true });
      return;
    }

    setAlbums((prev) => [...prev, { ...newAlbum, count: 0 }]);
    setSelectedAlbumId(uniqueId);
    setNewCatTitle('');
    setNewCatSubtitle('');
    setShowNewCategory(false);

    if (res.source === 'local') {
      setNeedsSql(true);
      onStatusBanner({
        text: `Created category "${cleanTitle}" locally. Run the Lens SQL in Supabase SQL Editor to sync across devices.`,
        isError: false
      });
    } else {
      onStatusBanner({ text: `Created image category "${cleanTitle}".`, isError: false });
    }
  }

  async function handleDeleteCategory(album: ManagedPhotoAlbum) {
    const res = await deleteAlbum(album.id);
    const remaining = albums.filter((a) => a.id !== album.id);
    setAlbums(remaining);
    setPhotos((prev) => prev.filter((p) => p.album !== album.id));
    if (selectedAlbumId === album.id) {
      setSelectedAlbumId(remaining[0]?.id || '');
    }
    onStatusBanner({
      text:
        res.source === 'supabase'
          ? `Deleted category "${album.title}".`
          : `Removed category "${album.title}" locally.`,
      isError: false
    });
  }

  async function handleProcessFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    if (!activeAlbum) {
      onStatusBanner({ text: 'Create or select an image category first.', isError: true });
      return;
    }

    setUploading(true);
    let successCount = 0;
    let lastWarning = '';
    const files = Array.from(fileList).slice(0, 8);

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const uploaded = await uploadLensImage(file);
      if (uploaded.error || !uploaded.url) {
        onStatusBanner({ text: uploaded.error || `Failed to upload ${file.name}.`, isError: true });
        continue;
      }
      if (uploaded.warning) lastWarning = uploaded.warning;

      const labelBase =
        uploadCaption.trim() ||
        file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() ||
        `${activeAlbum.title} · Frame`;

      const photo: ManagedPhoto = {
        id: `photo-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 5)}`,
        src: uploaded.url,
        alt: uploadAlt.trim() || labelBase,
        caption: files.length > 1 && uploadCaption.trim() ? `${labelBase} (${i + 1})` : labelBase,
        album: activeAlbum.id,
        sort_order: 0
      };

      const saved = await savePhoto(photo);
      if (saved.ok) {
        successCount += 1;
        setPhotos((prev) => [photo, ...prev]);
        setAlbums((prev) =>
          prev.map((a) =>
            a.id === activeAlbum.id
              ? { ...a, count: a.count + 1, cover: a.cover || photo.src }
              : a
          )
        );
        if (saved.source === 'local') {
          setNeedsSql(true);
        }
      }
    }

    setUploadCaption('');
    setUploadAlt('');
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (successCount > 0) {
      onStatusBanner({
        text: lastWarning
          ? `Uploaded ${successCount} photo(s) to "${activeAlbum.title}". ${lastWarning}`
          : `Uploaded ${successCount} photo(s) to "${activeAlbum.title}".`,
        isError: false
      });
    }
  }

  async function handleAddByUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAlbum) return;
    const safeUrl = sanitizeLensImageUrl(uploadUrl);
    if (!safeUrl || safeUrl.startsWith('data:')) {
      onStatusBanner({
        text: 'Enter a valid HTTPS image URL (or use the file uploader above).',
        isError: true
      });
      return;
    }

    setUploading(true);
    const caption = uploadCaption.trim() || `${activeAlbum.title} · New Frame`;
    const photo: ManagedPhoto = {
      id: `photo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      src: safeUrl,
      alt: uploadAlt.trim() || caption,
      caption,
      album: activeAlbum.id,
      sort_order: 0
    };
    const saved = await savePhoto(photo);
    setUploading(false);

    if (!saved.ok) {
      onStatusBanner({ text: saved.error || 'Could not add photo URL.', isError: true });
      return;
    }
    setPhotos((prev) => [photo, ...prev]);
    setAlbums((prev) =>
      prev.map((a) =>
        a.id === activeAlbum.id
          ? { ...a, count: a.count + 1, cover: a.cover || photo.src }
          : a
      )
    );
    setUploadUrl('');
    setUploadCaption('');
    setUploadAlt('');
    onStatusBanner({
      text:
        saved.source === 'supabase'
          ? `Added photo to "${activeAlbum.title}".`
          : `Added photo locally. Run the Lens SQL in Supabase SQL Editor to sync across devices.`,
      isError: false
    });
  }

  async function handleSetCover(photo: ManagedPhoto) {
    if (!activeAlbum) return;
    const res = await saveAlbum({
      id: activeAlbum.id,
      title: activeAlbum.title,
      subtitle: activeAlbum.subtitle,
      cover: photo.src,
      sort_order: activeAlbum.sort_order
    });
    setAlbums((prev) =>
      prev.map((a) => (a.id === activeAlbum.id ? { ...a, cover: photo.src } : a))
    );
    onStatusBanner({
      text:
        res.source === 'supabase'
          ? `Updated cover image for "${activeAlbum.title}".`
          : `Updated cover preview locally.`,
      isError: false
    });
  }

  async function handleDeletePhoto(photo: ManagedPhoto) {
    const res = await deletePhoto(photo.id);
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    setAlbums((prev) =>
      prev.map((a) =>
        a.id === photo.album ? { ...a, count: Math.max(0, a.count - 1) } : a
      )
    );
    onStatusBanner({
      text: res.source === 'supabase' ? 'Deleted photograph.' : 'Removed photograph locally.',
      isError: false
    });
  }

  return (
    <div className="animate-enter-2 space-y-4">
      {needsSql && (
        <div className="rounded-xl bg-li-accent/12 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-[#44403c] dark:text-white/80">
            Run the Lens SQL script in{' '}
            <span className="font-semibold">Supabase Dashboard → SQL Editor</span> to create{' '}
            <span className="font-mono">photo_albums</span>, <span className="font-mono">photos</span>, and the{' '}
            <span className="font-mono">lens-photos</span> storage bucket (JPEG/PNG/WebP/GIF only, 5 MB max).
          </p>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(LENS_SQL_SETUP);
              setSqlCopied(true);
              window.setTimeout(() => setSqlCopied(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg shrink-0 cursor-pointer"
          >
            {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{sqlCopied ? 'Copied Lens SQL' : 'Copy Lens SQL'}</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Categories (Albums) */}
        <aside className="lg:col-span-4 rounded-xl bg-li-surface shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                Image Categories
              </h2>
              <p className="text-xs text-[#6f6a62] dark:text-white/55 tabular-nums">
                {albums.length} albums · {photos.length} photos
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewCategory((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Category</span>
            </button>
          </div>

          {showNewCategory && (
            <form
              onSubmit={handleCreateCategory}
              className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] p-3.5 space-y-2.5"
            >
              <input
                type="text"
                required
                maxLength={80}
                value={newCatTitle}
                onChange={(e) => setNewCatTitle(e.target.value)}
                placeholder="Category name (e.g. Golden Hour)"
                className="w-full rounded-lg px-3 py-2 text-xs bg-white dark:bg-[#161616] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
              <input
                type="text"
                maxLength={140}
                value={newCatSubtitle}
                onChange={(e) => setNewCatSubtitle(e.target.value)}
                placeholder="Short subtitle"
                className="w-full rounded-lg px-3 py-2 text-xs bg-white dark:bg-[#161616] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewCategory(false)}
                  className="rounded-full px-3 py-1.5 text-xs text-[#6f6a62] dark:text-white/60 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="rounded-full px-4 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer disabled:opacity-60"
                >
                  {savingCat ? 'Creating…' : 'Create Category'}
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <p className="text-xs text-[#6f6a62] dark:text-white/55 py-6 text-center">
              Loading categories…
            </p>
          ) : (
            <div className="space-y-2">
              {albums.map((album) => {
                const active = activeAlbum?.id === album.id;
                const count = photos.filter((p) => p.album === album.id).length;
                return (
                  <div
                    key={album.id}
                    className={`rounded-lg p-2.5 flex items-center gap-3 transition-all ${
                      active
                        ? 'bg-li-accent/16 ring-1 ring-inset ring-li-accent/40'
                        : 'bg-black/[0.03] dark:bg-white/[0.045] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedAlbumId(album.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-lg overflow-hidden bg-black/[0.06] dark:bg-white/[0.08] shrink-0 flex items-center justify-center">
                        {album.cover ? (
                          <ImageWithFallback
                            src={album.cover}
                            alt={album.title}
                            className="w-full h-full object-cover"
                            containerClassName="w-full h-full"
                          />
                        ) : (
                          <Camera className="w-4 h-4 text-li-accent-strong" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#111111] dark:text-white truncate">
                          {album.title}
                        </p>
                        <p className="text-[11px] text-[#6f6a62] dark:text-white/55 truncate tabular-nums">
                          {count} {count === 1 ? 'frame' : 'frames'}
                        </p>
                      </div>
                    </button>

                    {albums.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCategory(album)}
                        aria-label={`Delete category ${album.title}`}
                        className="p-1.5 rounded-full text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right: Uploader & Gallery Grid */}
        <section className="lg:col-span-8 space-y-4">
          <div className="rounded-xl bg-li-surface shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Upload to {activeAlbum?.title || 'Category'}
                </h2>
                <p className="text-xs text-[#6f6a62] dark:text-white/55">
                  JPEG, PNG, WebP, or GIF up to 5 MB each. SVG and HTML files are blocked for security.
                </p>
              </div>
              {albums.length > 0 && (
                <div className="w-48">
                  <SelectMenu
                    ariaLabel="Target image category"
                    value={activeAlbum?.id || ''}
                    onChange={(val) => setSelectedAlbumId(val)}
                    options={albums.map((a) => ({ value: a.id, label: a.title }))}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={160}
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="Caption (optional — e.g. Dusk over Lagos)"
                className="w-full rounded-lg px-3.5 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
              <input
                type="text"
                maxLength={140}
                value={uploadAlt}
                onChange={(e) => setUploadAlt(e.target.value)}
                placeholder="Alt description for accessibility (optional)"
                className="w-full rounded-lg px-3.5 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
            </div>

            {/* Drag & Drop Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleProcessFiles(e.dataTransfer.files);
              }}
              className={`rounded-xl p-8 text-center transition-all ${
                dragActive
                  ? 'bg-li-accent/18 ring-2 ring-inset ring-li-accent'
                  : 'bg-black/[0.03] dark:bg-white/[0.045]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={(e) => void handleProcessFiles(e.target.files)}
                className="sr-only"
                id="lens-photo-upload-input"
              />
              <div className="w-11 h-11 rounded-full bg-li-accent/15 text-li-accent-strong mx-auto flex items-center justify-center mb-3">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-[#111111] dark:text-white">
                {uploading ? 'Uploading photographs…' : 'Drag & drop photos here'}
              </p>
              <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                or select up to 8 images at once from your device
              </p>
              <label
                htmlFor="lens-photo-upload-input"
                className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Choose Images</span>
              </label>
            </div>

            {/* Or Add via HTTPS URL */}
            <form onSubmit={handleAddByUrl} className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={uploadUrl}
                onChange={(e) => setUploadUrl(e.target.value)}
                placeholder="Or paste an https:// image URL…"
                className="flex-1 min-w-0 rounded-full px-4 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
              <button
                type="submit"
                disabled={uploading || !uploadUrl.trim()}
                className="rounded-full px-5 py-2 text-xs font-semibold bg-black/[0.07] dark:bg-white/[0.1] text-[#111111] dark:text-white hover:bg-li-accent hover:text-li-accent-fg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                Add URL
              </button>
            </form>
          </div>

          {/* Photo Grid */}
          <div className="rounded-xl bg-li-surface shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                {activeAlbum?.title || 'Photos'} ({activePhotos.length})
              </h3>
              <span className="text-xs text-[#6f6a62] dark:text-white/55">
                {activeAlbum?.subtitle}
              </span>
            </div>

            {activePhotos.length === 0 ? (
              <p className="py-10 text-sm text-center text-[#6f6a62] dark:text-white/55">
                No photographs in this category yet. Upload images above to publish them live.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activePhotos.map((photo) => {
                  const isCover = activeAlbum?.cover === photo.src;
                  return (
                    <div
                      key={photo.id}
                      className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-black/[0.05] dark:bg-black/40">
                        <ImageWithFallback
                          src={photo.src}
                          alt={photo.alt}
                          className="w-full h-full object-cover"
                          containerClassName="w-full h-full"
                        />
                      </div>
                      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                        <p className="font-serif italic text-sm text-[#111111] dark:text-white/90 line-clamp-2">
                          {photo.caption}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSetCover(photo)}
                            className={`text-[11px] font-medium cursor-pointer ${
                              isCover
                                ? 'text-li-accent-strong font-semibold'
                                : 'text-[#6f6a62] dark:text-white/60 hover:text-[#111111] dark:hover:text-white'
                            }`}
                          >
                            {isCover ? 'Album Cover' : 'Set as Cover'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePhoto(photo)}
                            aria-label={`Delete ${photo.caption}`}
                            className="p-1.5 rounded-full text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
