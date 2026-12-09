import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { uploadAvatar, removeAvatar } from '../api/auth';
import Avatar from './Avatar.jsx';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const OUTPUT_SIZE = 256;
const MAX_DATA_URL = 88 * 1024; // keep under the server's limit

// Crops the picked image to a centred square, scales it to 256px and encodes it as JPEG,
// lowering quality until it is small enough to store with the account.
function resizeToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; // transparent PNGs get a white background in JPEG
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      for (const q of [0.88, 0.8, 0.7, 0.6, 0.5]) {
        const data = canvas.toDataURL('image/jpeg', q);
        if (data.length <= MAX_DATA_URL) return resolve(data);
      }
      reject(new Error('That image is too detailed to use. Try another photo.'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file could not be read as an image.'));
    };
    img.src = url;
  });
}

function CameraIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

// Profile photo with add / change / remove controls.
// variant "inline": photo with buttons beside it (Settings).
// variant "hero":   large photo with a camera button on it and a remove link below (Profile page, dark background).
export default function AvatarEditor({ variant = 'inline' }) {
  const { user, setUser } = useAuth();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(null); // null | 'upload' | 'remove'
  const [error, setError] = useState('');

  const pick = () => inputRef.current?.click();

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    setError('');
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return setError('Choose a JPG, PNG, WebP or GIF image.');
    if (file.size > MAX_FILE_BYTES) return setError('That file is over 10 MB. Choose a smaller photo.');
    setBusy('upload');
    try {
      const dataUrl = await resizeToDataUrl(file);
      const { user: updated } = await uploadAvatar(dataUrl);
      setUser(updated);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not upload your photo.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setError('');
    setBusy('remove');
    try {
      const { user: updated } = await removeAvatar();
      setUser(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove your photo.');
    } finally {
      setBusy(null);
    }
  };

  const fileInput = <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={onFile} />;
  const hasPhoto = Boolean(user?.avatar);

  if (variant === 'hero') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <div className="relative group">
          <Avatar user={user} className="w-24 h-24 border-4 border-cream/80 shadow-lg" textClassName="text-3xl" />
          <button
            type="button"
            onClick={pick}
            disabled={Boolean(busy)}
            aria-label="Change profile photo"
            className="absolute inset-0 rounded-full flex flex-col items-center justify-center gap-0.5 bg-ink/55 text-cream text-[11px] font-medium opacity-0 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer transition-opacity disabled:cursor-wait"
          >
            {busy ? (
              <span className="w-6 h-6 rounded-full border-2 border-cream/40 border-t-cream animate-spin" />
            ) : (
              <>
                <CameraIcon className="w-6 h-6" />
                Change
              </>
            )}
          </button>
          <button
            type="button"
            onClick={pick}
            disabled={Boolean(busy)}
            aria-hidden="true"
            tabIndex={-1}
            className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-gold text-cream border-2 border-cream flex items-center justify-center shadow cursor-pointer hover:bg-gold-light hover:text-ink transition-colors"
          >
            <CameraIcon className="w-4 h-4" />
          </button>
        </div>
        {hasPhoto && (
          <button
            type="button"
            onClick={remove}
            disabled={Boolean(busy)}
            className="text-xs text-cream/80 underline-offset-2 cursor-pointer hover:text-cream hover:underline disabled:opacity-50"
          >
            {busy === 'remove' ? 'Resetting…' : 'Use default photo'}
          </button>
        )}
        {error && <p className="text-xs text-red-200 bg-red-900/40 rounded px-2 py-1 max-w-[14rem] text-center">{error}</p>}
        {fileInput}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative">
          <Avatar user={user} className="w-20 h-20 border-2 border-gold-light" textClassName="text-2xl" />
          {busy && (
            <span className="absolute inset-0 rounded-full bg-white/60 flex items-center justify-center">
              <span className="w-6 h-6 rounded-full border-2 border-gold/30 border-t-gold animate-spin" />
            </span>
          )}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={pick}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-gold text-white cursor-pointer hover:bg-gold-dark hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-wait"
            >
              <CameraIcon className="w-4 h-4" />
              {busy === 'upload' ? 'Uploading…' : 'Change photo'}
            </button>
            {hasPhoto && (
              <button
                type="button"
                onClick={remove}
                disabled={Boolean(busy)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-stone-300 text-stone-700 cursor-pointer hover:border-red-300 hover:text-red-700 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                {busy === 'remove' ? 'Resetting…' : 'Remove & use default'}
              </button>
            )}
          </div>
          <p className="text-xs text-stone-500">
            {hasPhoto ? 'Using your own photo.' : 'Using the default photo.'} JPG, PNG, WebP or GIF, up to 10 MB, cropped to a square.
          </p>
        </div>
      </div>
      {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mt-3">{error}</p>}
      {fileInput}
    </div>
  );
}
