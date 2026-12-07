import { useRef, useState } from 'react';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import UserAvatar from './UserAvatar';
import { uploadProfileAvatar, removeProfileAvatar } from '../../services/api';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

// Estimates the byte size of a base64 data URL
function dataUrlByteSize(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  return (base64.length * 3) / 4;
}

// Reads an image File object into a base64 data URL string
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

// Resizes and compresses an image file until it fits under 5MB
function compressImageUnder5MB(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to initialize image compression.'));
        return;
      }

      let maxDim = 1600;
      const qualities = [0.9, 0.78, 0.65, 0.5, 0.35];

      for (let round = 0; round < 3; round++) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        for (const q of qualities) {
          const compressed = canvas.toDataURL('image/jpeg', q);
          if (dataUrlByteSize(compressed) < MAX_FILE_BYTES) {
            resolve(compressed);
            return;
          }
        }
        maxDim = Math.round(maxDim * 0.6);
      }

      reject(new Error('Could not compress image under 5MB.'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not load the selected image file.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Reusable profile picture uploader with upload, replace, and remove actions.
 */
export default function ProfileAvatarEditor({
  user = {},
  onUserUpdate,
  getToken,
  showToast,
  accent = 'blue',
  compact = false
}) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);

  const busy = uploading || removing;
  const hasAvatar = Boolean(user?.avatar);

  const accentClasses =
    accent === 'indigo'
      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
      : 'bg-blue-600 hover:bg-blue-700 text-white';

  const avatarBgClass =
    accent === 'indigo'
      ? 'bg-indigo-600 text-white'
      : 'bg-blue-600 text-white';

  // Validates, compresses if needed, and uploads the selected avatar image
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      showToast?.('Please select a JPG or PNG image.', 'error');
      return;
    }

    setUploading(true);
    try {
      const dataUrl =
        file.size >= MAX_FILE_BYTES
          ? await compressImageUnder5MB(file)
          : await readFileAsDataUrl(file);

      if (typeof dataUrl !== 'string') {
        throw new Error('Could not read the selected image file.');
      }

      const token = await getToken?.();
      if (!token) throw new Error('Authentication required');
      const res = await uploadProfileAvatar(token, dataUrl);
      if (res.user && onUserUpdate) {
        onUserUpdate(res.user);
      }
      showToast?.(res.message || 'Profile picture updated!', 'success');
    } catch (err) {
      showToast?.(err.message || 'Failed to upload profile picture', 'error');
    } finally {
      setUploading(false);
    }
  };

  // Deletes the user's current profile picture
  const handleRemove = async () => {
    if (!hasAvatar || busy) return;
    setRemoving(true);
    try {
      const token = await getToken?.();
      if (!token) throw new Error('Authentication required');
      const res = await removeProfileAvatar(token);
      if (res.user && onUserUpdate) {
        onUserUpdate(res.user);
      }
      showToast?.(res.message || 'Profile picture removed', 'info');
    } catch (err) {
      showToast?.(err.message || 'Failed to remove profile picture', 'error');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className={`flex items-center gap-4 ${compact ? 'p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800' : 'p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800'}`}>
      <div className="relative shrink-0">
        <UserAvatar
          src={user?.avatar}
          name={user?.name}
          fallback={accent === 'indigo' ? 'AD' : 'U'}
          className={`${compact ? 'w-14 h-14 text-base' : 'w-18 h-18 text-xl'} rounded-2xl shadow-sm ${avatarBgClass}`}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          title={hasAvatar ? 'Replace profile picture' : 'Upload profile picture'}
          className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-center shadow-sm cursor-pointer disabled:opacity-50"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-xs font-bold text-slate-900 dark:text-white">
          Profile Picture
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${accentClasses}`}
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{uploading ? 'Uploading...' : hasAvatar ? 'Replace Photo' : 'Upload Photo'}</span>
          </button>

          {hasAvatar && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={busy}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200/80 dark:border-rose-900/60 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              {removing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>{removing ? 'Removing...' : 'Remove'}</span>
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
