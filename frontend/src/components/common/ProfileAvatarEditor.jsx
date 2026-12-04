import { useRef, useState } from 'react';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import UserAvatar from './UserAvatar';
import { uploadProfileAvatar, removeProfileAvatar } from '../../services/api';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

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

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      showToast?.('Please select a JPG, PNG, WebP, or GIF image.', 'error');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      showToast?.('Image size must be 10MB or smaller.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== 'string') return;

      setUploading(true);
      try {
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
    reader.onerror = () => {
      showToast?.('Could not read the selected image file.', 'error');
    };
    reader.readAsDataURL(file);
  };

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
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
          JPG, PNG, WebP or GIF up to 10MB
        </p>
        <div className="flex flex-wrap items-center gap-2 mt-2.5">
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
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
