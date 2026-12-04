import { useState } from 'react';

/**
 * Renders a user's profile picture when available, falling back to uppercase initials.
 */
export default function UserAvatar({
  src = '',
  name = '',
  fallback = 'U',
  className = 'w-9 h-9 rounded-xl bg-blue-600 text-white text-xs',
  imgClassName = ''
}) {
  const [failedSrc, setFailedSrc] = useState(null);

  const initials = (name || '').trim()
    ? name.trim().slice(0, 2).toUpperCase()
    : fallback;

  if (src && failedSrc !== src) {
    return (
      <div className={`overflow-hidden flex items-center justify-center shrink-0 ${className}`}>
        <img
          src={src}
          alt={name || 'User avatar'}
          onError={() => setFailedSrc(src)}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div className={`font-bold flex items-center justify-center shrink-0 select-none ${className}`}>
      {initials}
    </div>
  );
}
