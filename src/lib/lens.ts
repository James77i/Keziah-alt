import { PHOTO_ALBUMS, PHOTOS } from '../data/catalog';
import { supabase } from './supabase';

export interface ManagedPhotoAlbum {
  id: string;
  title: string;
  subtitle: string;
  cover: string;
  sort_order: number;
  count: number;
  created_at?: string;
}

export interface ManagedPhoto {
  id: string;
  src: string;
  alt: string;
  caption: string;
  album: string;
  sort_order: number;
  created_at?: string;
}

export interface LensLibraryData {
  albums: ManagedPhotoAlbum[];
  photos: ManagedPhoto[];
}

const LOCAL_LENS_KEY = 'luminous-lens-v1';
export const LENS_UPDATED_EVENT = 'luminous-lens-updated';
export const LENS_BUCKET = 'lens-photos';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif'
]);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

export function sanitizeLensImageUrl(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (/^https:\/\//i.test(trimmed)) {
    return trimmed;
  }
  // Allow only raster base64 data URLs (explicitly reject SVG / HTML)
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function slugifyAlbumId(raw: string): string {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `album-${Date.now().toString(36)}`;
}

function seedLensLibrary(): LensLibraryData {
  const photos: ManagedPhoto[] = PHOTOS.map((p, idx) => ({
    id: p.id,
    src: p.src,
    alt: p.alt,
    caption: p.caption,
    album: p.album,
    sort_order: idx
  }));
  const albums: ManagedPhotoAlbum[] = PHOTO_ALBUMS.map((a, idx) => ({
    id: a.id,
    title: a.title,
    subtitle: a.subtitle,
    cover: a.cover,
    sort_order: idx,
    count: photos.filter((p) => p.album === a.id).length
  }));
  return { albums, photos };
}

function computeAlbumCounts(
  albums: ManagedPhotoAlbum[],
  photos: ManagedPhoto[]
): ManagedPhotoAlbum[] {
  return albums.map((album) => {
    const albumPhotos = photos.filter((p) => p.album === album.id);
    return {
      ...album,
      count: albumPhotos.length,
      cover: sanitizeLensImageUrl(album.cover) || albumPhotos[0]?.src || ''
    };
  });
}

function readLocalLens(): LensLibraryData | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_LENS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LensLibraryData>;
    if (!Array.isArray(parsed.albums) || !Array.isArray(parsed.photos)) return null;
    if (parsed.albums.length === 0) return null;
    const photos = parsed.photos
      .map((p) => ({ ...p, src: sanitizeLensImageUrl(p.src) }))
      .filter((p) => Boolean(p.id && p.src))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const albums = computeAlbumCounts(
      parsed.albums.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
      photos
    );
    return { albums, photos };
  } catch {
    return null;
  }
}

function writeLocalLens(data: LensLibraryData) {
  const payload: LensLibraryData = {
    albums: computeAlbumCounts(data.albums, data.photos),
    photos: data.photos
  };
  try {
    window.localStorage.setItem(LOCAL_LENS_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
  window.dispatchEvent(new CustomEvent(LENS_UPDATED_EVENT, { detail: payload }));
}

export function getCachedLensLibrary(): LensLibraryData {
  return readLocalLens() || seedLensLibrary();
}

export async function fetchLensLibrary(): Promise<{
  data: LensLibraryData;
  source: 'supabase' | 'local';
  needsSql: boolean;
}> {
  try {
    const [albumsRes, photosRes] = await Promise.all([
      supabase
        .from('photo_albums')
        .select('id, title, subtitle, cover, sort_order, created_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('photos')
        .select('id, src, alt, caption, album, sort_order, created_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false })
    ]);

    const err = albumsRes.error || photosRes.error;
    if (err) {
      const msg = err.message.toLowerCase();
      const missingTable =
        msg.includes('does not exist') ||
        msg.includes('could not find the table') ||
        msg.includes('permission denied');
      return {
        data: getCachedLensLibrary(),
        source: 'local',
        needsSql: missingTable
      };
    }

    const rawAlbums = (albumsRes.data || []) as Array<{
      id: string;
      title: string;
      subtitle: string;
      cover: string;
      sort_order: number;
      created_at?: string;
    }>;
    const rawPhotos = (photosRes.data || []) as Array<{
      id: string;
      src: string;
      alt: string;
      caption: string;
      album: string;
      sort_order: number;
      created_at?: string;
    }>;

    if (rawAlbums.length === 0) {
      return { data: getCachedLensLibrary(), source: 'supabase', needsSql: false };
    }

    const photos: ManagedPhoto[] = rawPhotos
      .map((p, idx) => ({
        id: String(p.id),
        src: sanitizeLensImageUrl(p.src),
        alt: String(p.alt || p.caption || 'Photograph'),
        caption: String(p.caption || 'Untitled frame'),
        album: String(p.album),
        sort_order: typeof p.sort_order === 'number' ? p.sort_order : idx,
        created_at: p.created_at
      }))
      .filter((p) => Boolean(p.src));

    const albums = computeAlbumCounts(
      rawAlbums.map((a, idx) => ({
        id: String(a.id),
        title: String(a.title),
        subtitle: String(a.subtitle || ''),
        cover: sanitizeLensImageUrl(a.cover),
        sort_order: typeof a.sort_order === 'number' ? a.sort_order : idx,
        count: 0,
        created_at: a.created_at
      })),
      photos
    );

    const payload = { albums, photos };
    writeLocalLens(payload);
    return { data: payload, source: 'supabase', needsSql: false };
  } catch {
    return { data: getCachedLensLibrary(), source: 'local', needsSql: true };
  }
}

export function validateLensImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return 'Only JPEG, PNG, WebP, and GIF images are allowed (SVG and HTML files are blocked for security).';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `Image is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max size is 5 MB.`;
  }
  return null;
}

function compressImageToDataUrl(file: File, maxDimension = 1280, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (file.type === 'image/gif') {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image data.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
        resolve(canvas.toDataURL(outputType, quality));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadLensImage(file: File): Promise<{
  url?: string;
  source?: 'storage' | 'inline';
  warning?: string;
  error?: string;
}> {
  const validationError = validateLensImageFile(file);
  if (validationError) {
    return { error: validationError };
  }

  const ext = MIME_TO_EXT[file.type] || 'jpg';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const filePath = `uploads/${Date.now()}-${rand}.${ext}`;

  try {
    const { error: uploadErr } = await supabase.storage
      .from(LENS_BUCKET)
      .upload(filePath, file, {
        contentType: file.type,
        cacheControl: '31536000',
        upsert: false
      });

    if (!uploadErr) {
      const { data: pub } = supabase.storage.from(LENS_BUCKET).getPublicUrl(filePath);
      const safeUrl = sanitizeLensImageUrl(pub?.publicUrl);
      if (safeUrl) {
        return { url: safeUrl, source: 'storage' };
      }
    }
  } catch {
    // Fallback to compressed inline data URL below
  }

  try {
    const compressed = await compressImageToDataUrl(file);
    const safeData = sanitizeLensImageUrl(compressed);
    if (!safeData) {
      return { error: 'Compressed image failed security validation.' };
    }
    return {
      url: safeData,
      source: 'inline',
      warning:
        'Supabase Storage bucket "lens-photos" is not active yet — saved as a compressed image preview. Run the Lens SQL to enable cloud CDN storage.'
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Image upload failed.' };
  }
}

export async function saveAlbum(album: Omit<ManagedPhotoAlbum, 'count'>): Promise<{
  ok: boolean;
  source: 'supabase' | 'local';
  error?: string;
}> {
  const cleanAlbum: ManagedPhotoAlbum = {
    id: album.id.trim() || slugifyAlbumId(album.title),
    title: album.title.trim().slice(0, 80),
    subtitle: album.subtitle.trim().slice(0, 140),
    cover: sanitizeLensImageUrl(album.cover),
    sort_order: Number.isFinite(album.sort_order) ? album.sort_order : 0,
    count: 0
  };
  if (!cleanAlbum.title) {
    return { ok: false, source: 'local', error: 'Category title is required.' };
  }

  const current = getCachedLensLibrary();
  const exists = current.albums.some((a) => a.id === cleanAlbum.id);
  const nextAlbums = exists
    ? current.albums.map((a) => (a.id === cleanAlbum.id ? { ...a, ...cleanAlbum } : a))
    : [...current.albums, cleanAlbum];
  nextAlbums.sort((a, b) => a.sort_order - b.sort_order);
  writeLocalLens({ albums: nextAlbums, photos: current.photos });

  try {
    const { error } = await supabase.from('photo_albums').upsert(
      {
        id: cleanAlbum.id,
        title: cleanAlbum.title,
        subtitle: cleanAlbum.subtitle,
        cover: cleanAlbum.cover,
        sort_order: cleanAlbum.sort_order
      },
      { onConflict: 'id' }
    );
    if (error) {
      return { ok: true, source: 'local', error: error.message };
    }
    return { ok: true, source: 'supabase' };
  } catch (err) {
    return {
      ok: true,
      source: 'local',
      error: err instanceof Error ? err.message : 'Saved locally only.'
    };
  }
}

export async function deleteAlbum(albumId: string): Promise<{
  ok: boolean;
  source: 'supabase' | 'local';
  error?: string;
}> {
  const current = getCachedLensLibrary();
  const nextAlbums = current.albums.filter((a) => a.id !== albumId);
  const nextPhotos = current.photos.filter((p) => p.album !== albumId);
  writeLocalLens({ albums: nextAlbums, photos: nextPhotos });

  try {
    const { error } = await supabase.from('photo_albums').delete().eq('id', albumId);
    if (error) {
      return { ok: true, source: 'local', error: error.message };
    }
    return { ok: true, source: 'supabase' };
  } catch (err) {
    return {
      ok: true,
      source: 'local',
      error: err instanceof Error ? err.message : 'Deleted locally only.'
    };
  }
}

export async function savePhoto(photo: ManagedPhoto): Promise<{
  ok: boolean;
  source: 'supabase' | 'local';
  error?: string;
}> {
  const safeSrc = sanitizeLensImageUrl(photo.src);
  if (!safeSrc) {
    return {
      ok: false,
      source: 'local',
      error: 'Please upload a valid JPEG/PNG/WebP/GIF image or enter an HTTPS image URL.'
    };
  }

  const cleanPhoto: ManagedPhoto = {
    id: photo.id.trim() || `photo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    src: safeSrc,
    alt: photo.alt.trim().slice(0, 140) || photo.caption.trim().slice(0, 140) || 'Photograph',
    caption: photo.caption.trim().slice(0, 160) || 'Untitled frame',
    album: photo.album.trim(),
    sort_order: Number.isFinite(photo.sort_order) ? photo.sort_order : 0
  };

  const current = getCachedLensLibrary();
  const exists = current.photos.some((p) => p.id === cleanPhoto.id);
  const nextPhotos = exists
    ? current.photos.map((p) => (p.id === cleanPhoto.id ? cleanPhoto : p))
    : [cleanPhoto, ...current.photos];
  const nextAlbums = current.albums.map((a) =>
    a.id === cleanPhoto.album && !a.cover ? { ...a, cover: cleanPhoto.src } : a
  );
  writeLocalLens({ albums: nextAlbums, photos: nextPhotos });

  try {
    const { error } = await supabase.from('photos').upsert(
      {
        id: cleanPhoto.id,
        src: cleanPhoto.src,
        alt: cleanPhoto.alt,
        caption: cleanPhoto.caption,
        album: cleanPhoto.album,
        sort_order: cleanPhoto.sort_order
      },
      { onConflict: 'id' }
    );
    if (error) {
      return { ok: true, source: 'local', error: error.message };
    }
    return { ok: true, source: 'supabase' };
  } catch (err) {
    return {
      ok: true,
      source: 'local',
      error: err instanceof Error ? err.message : 'Saved locally only.'
    };
  }
}

export async function deletePhoto(photoId: string): Promise<{
  ok: boolean;
  source: 'supabase' | 'local';
  error?: string;
}> {
  const current = getCachedLensLibrary();
  const nextPhotos = current.photos.filter((p) => p.id !== photoId);
  writeLocalLens({ albums: current.albums, photos: nextPhotos });

  try {
    const { error } = await supabase.from('photos').delete().eq('id', photoId);
    if (error) {
      return { ok: true, source: 'local', error: error.message };
    }
    return { ok: true, source: 'supabase' };
  } catch (err) {
    return {
      ok: true,
      source: 'local',
      error: err instanceof Error ? err.message : 'Deleted locally only.'
    };
  }
}

function escapeSql(value: string): string {
  return value.replace(/'/g, "''");
}

export const LENS_SQL_SETUP = `-- Through My Lens Albums, Photos & Storage Bucket
create table if not exists public.photo_albums (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  cover text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.photos (
  id text primary key,
  album text not null references public.photo_albums(id) on delete cascade,
  src text not null,
  alt text not null default '',
  caption text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

grant select on table public.photo_albums, public.photos to anon, authenticated;
grant insert, update, delete on table public.photo_albums, public.photos to authenticated;

alter table public.photo_albums enable row level security;
drop policy if exists "photo_albums_select_policy" on public.photo_albums;
create policy "photo_albums_select_policy" on public.photo_albums
  for select using (true);
drop policy if exists "photo_albums_write_policy" on public.photo_albums;
create policy "photo_albums_write_policy" on public.photo_albums
  for all to authenticated
  using (public.has_admin_permission('manage_lens'))
  with check (public.has_admin_permission('manage_lens'));

alter table public.photos enable row level security;
drop policy if exists "photos_select_policy" on public.photos;
create policy "photos_select_policy" on public.photos
  for select using (true);
drop policy if exists "photos_write_policy" on public.photos;
create policy "photos_write_policy" on public.photos
  for all to authenticated
  using (public.has_admin_permission('manage_lens'))
  with check (public.has_admin_permission('manage_lens'));

insert into public.photo_albums (id, title, subtitle, cover, sort_order)
values
${PHOTO_ALBUMS.map(
  (a, idx) =>
    `  ('${escapeSql(a.id)}', '${escapeSql(a.title)}', '${escapeSql(a.subtitle)}', '${escapeSql(a.cover)}', ${idx})`
).join(',\n')}
on conflict (id) do nothing;

insert into public.photos (id, album, src, alt, caption, sort_order)
values
${PHOTOS.map(
  (p, idx) =>
    `  ('${escapeSql(p.id)}', '${escapeSql(p.album)}', '${escapeSql(p.src)}', '${escapeSql(p.alt)}', '${escapeSql(p.caption)}', ${idx})`
).join(',\n')}
on conflict (id) do nothing;

-- Storage bucket for uploaded Lens photography (blocks SVG/HTML via allowed_mime_types)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lens-photos', 'lens-photos', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "lens_photos_public_read" on storage.objects;
create policy "lens_photos_public_read" on storage.objects
  for select using (bucket_id = 'lens-photos');

drop policy if exists "lens_photos_admin_write" on storage.objects;
create policy "lens_photos_admin_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'lens-photos' and public.has_admin_permission('manage_lens'));

drop policy if exists "lens_photos_admin_update" on storage.objects;
create policy "lens_photos_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'lens-photos' and public.has_admin_permission('manage_lens'))
  with check (bucket_id = 'lens-photos' and public.has_admin_permission('manage_lens'));

drop policy if exists "lens_photos_admin_delete" on storage.objects;
create policy "lens_photos_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'lens-photos' and public.has_admin_permission('manage_lens'));`;
