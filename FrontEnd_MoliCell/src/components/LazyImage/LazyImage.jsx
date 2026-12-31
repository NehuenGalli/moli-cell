import { useEffect, useRef, useState } from 'react';

export default function LazyImage({ src, fallback, alt, ...props }) {
  const imageRef = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver !== 'function');
  const [failedSrc, setFailedSrc] = useState(null);

  useEffect(() => {
    if (visible) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '150px', threshold: 0.01 });
    observer.observe(imageRef.current);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <img
      {...props}
      ref={imageRef}
      src={visible ? (failedSrc === src ? fallback : src) : undefined}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => { if (fallback && failedSrc !== src) setFailedSrc(src); }}
    />
  );
}
