import { ImageOff, ImageIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { resolveFileUrl } from '../api/client';
import type { PhotoRef } from '../types/api';

interface PhotoImageProps {
  url: string | null | undefined;
  alt: string;
  className?: string;
  imgClassName?: string;
  /** 사진이 없거나 로드 실패 시 표시할 문구 */
  placeholderLabel?: string;
  fit?: 'cover' | 'contain';
}

/**
 * 서명 URL을 resolveFileUrl()로 변환해 렌더링한다.
 * 사진이 없거나 로드에 실패하면 소프트 블루 플레이스홀더를 보여준다.
 */
export function PhotoImage({
  url,
  alt,
  className = '',
  imgClassName = '',
  placeholderLabel,
  fit = 'cover',
}: PhotoImageProps) {
  const src = resolveFileUrl(url);
  const imgRef = useRef<HTMLImageElement>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const failed = Boolean(src) && failedSrc === src;
  const loaded = Boolean(src) && loadedSrc === src;

  useEffect(() => {
    const el = imgRef.current;
    if (src && el && el.complete) {
      if (el.naturalWidth > 0) setLoadedSrc(src);
      else setFailedSrc(src);
    }
  }, [src]);

  if (!src || failed) {
    const Icon = src ? ImageOff : ImageIcon;
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[var(--color-primary-soft)] text-center text-[var(--color-primary)] ${className}`}
        role="img"
        aria-label={src ? `${alt} (불러오기 실패)` : `${alt} (사진 없음)`}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-[8px] border-2 border-current">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className="px-2 text-xs font-semibold">
          {placeholderLabel ?? (src ? '사진을 불러오지 못했어요' : '사진 없음')}
        </span>
        {src && failed && (
          <span className="px-2 text-[11px] font-normal text-[var(--color-text-subtle)]">
            링크가 만료되었을 수 있어요. 새로고침해 주세요.
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[var(--color-surface-muted)] ${className}`}>
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-[var(--color-primary-soft)]" aria-hidden />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        onLoad={() => setLoadedSrc(src)}
        onError={() => setFailedSrc(src)}
        className={`h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${imgClassName}`}
      />
    </div>
  );
}

interface PhotoGalleryProps {
  photos: PhotoRef[];
  altPrefix: string;
  emptyLabel?: string;
  mainClassName?: string;
}

/** 큰 사진 1장 + 썸네일 선택 갤러리 */
export function PhotoGallery({
  photos,
  altPrefix,
  emptyLabel = '첨부된 사진이 없어요',
  mainClassName = 'h-72',
}: PhotoGalleryProps) {
  const [index, setIndex] = useState(0);
  const safeIndex = Math.min(index, Math.max(0, photos.length - 1));
  const current = photos[safeIndex];

  if (photos.length === 0) {
    return (
      <PhotoImage
        url={null}
        alt={altPrefix}
        placeholderLabel={emptyLabel}
        className={`w-full rounded-2xl ${mainClassName}`}
      />
    );
  }

  return (
    <div>
      <a
        href={resolveFileUrl(current.url)}
        target="_blank"
        rel="noreferrer"
        className="block"
        aria-label={`${altPrefix} ${safeIndex + 1} 원본 크기로 보기`}
      >
        <PhotoImage
          url={current.url}
          alt={`${altPrefix} ${safeIndex + 1}`}
          fit="contain"
          className={`w-full rounded-2xl ${mainClassName}`}
        />
      </a>
      {photos.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-2" role="tablist" aria-label={`${altPrefix} 목록`}>
          {photos.map((photo, i) => (
            <button
              key={photo.id}
              type="button"
              role="tab"
              aria-selected={i === safeIndex}
              aria-label={`${altPrefix} ${i + 1} 보기`}
              onClick={() => setIndex(i)}
              className={`overflow-hidden rounded-[8px] border-2 transition ${i === safeIndex ? 'border-[var(--color-primary)]' : 'border-transparent opacity-70 hover:opacity-100'}`}
            >
              <PhotoImage
                url={photo.url}
                alt={`${altPrefix} ${i + 1} 썸네일`}
                placeholderLabel=" "
                className="h-14 w-14"
              />
            </button>
          ))}
        </div>
      )}
      <p className="mt-1.5 text-[11px] text-[var(--color-text-subtle)]">
        사진 {photos.length}장 · 사진을 누르면 원본 크기로 볼 수 있어요
      </p>
    </div>
  );
}

/** 인쇄용: 모든 사진을 격자로 나열 */
export function PhotoGrid({
  photos,
  altPrefix,
  emptyLabel = '첨부된 사진이 없어요',
}: {
  photos: PhotoRef[];
  altPrefix: string;
  emptyLabel?: string;
}) {
  if (photos.length === 0) {
    return (
      <div className="rounded-[12px] bg-[var(--color-surface-subtle)] px-4 py-3 text-xs text-[var(--color-text-subtle)]">
        {emptyLabel}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-2">
      {photos.map((photo, i) => (
        <a
          key={photo.id}
          href={resolveFileUrl(photo.url)}
          target="_blank"
          rel="noreferrer"
          className="print-avoid-break block"
          aria-label={`${altPrefix} ${i + 1} 원본 크기로 보기`}
        >
          <PhotoImage
            url={photo.url}
            alt={`${altPrefix} ${i + 1}`}
            className="aspect-[4/3] w-full rounded-[12px]"
          />
        </a>
      ))}
    </div>
  );
}
