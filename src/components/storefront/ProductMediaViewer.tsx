'use client';

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  ZoomIn,
} from 'lucide-react';
import { getSafeImageUrl } from '@/lib/cart-session';
import { Modal } from '@/components/ui';
import { useI18nStore } from '@/stores/i18n.store';

interface ProductMediaViewerProps {
  images: string[];
  alt: string;
  heightClassName?: string;
  desktopHeightPx?: number;
  roundedClassName?: string;
  wrapperClassName?: string;
  borderClassName?: string;
  showThumbnails?: boolean;
  showFloatingDots?: boolean;
  badgeOverlay?: React.ReactNode;
  enableZoomOnHover?: boolean;
  defaultAutoPlay?: boolean;
  displayMode?: 'thumbnails-bottom' | 'thumbnails-left' | 'grid-2x2' | 'single' | 'floating-dots';
  animationMode?: 'zoom-hover' | 'fade' | 'slide' | 'none';
  objectFit?: 'cover' | 'contain';
  preferredImageUrl?: string | null;
}

export function ProductMediaViewer({
  images,
  alt,
  heightClassName = 'h-[420px] sm:h-[520px] lg:h-[580px]',
  desktopHeightPx,
  roundedClassName = 'rounded-[32px]',
  wrapperClassName = 'space-y-3 w-full',
  borderClassName = 'border border-neutral-200',
  showThumbnails = true,
  showFloatingDots = false,
  badgeOverlay,
  enableZoomOnHover = true,
  defaultAutoPlay = true,
  displayMode = 'thumbnails-bottom',
  animationMode,
  objectFit = 'cover',
  preferredImageUrl,
}: ProductMediaViewerProps) {
  const { t } = useI18nStore();
  const safeImages = React.useMemo(() => {
    const clean = (images || []).filter(Boolean).map((u) => getSafeImageUrl(u));
    return clean.length > 0 ? Array.from(new Set(clean)) : ['/images/royal-logo.jpg'];
  }, [images]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isAutoplay, setIsAutoplay] = useState(defaultAutoPlay);
  const [isFullscreenHovered, setIsFullscreenHovered] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenZoom, setFullscreenZoom] = useState(false);
  const [fsZoomOrigin, setFsZoomOrigin] = useState({ x: 50, y: 50 });
  const fsContainerRef = React.useRef<HTMLDivElement | null>(null);
  const swipeStartXRef = React.useRef<number | null>(null);
  const didDragRef = React.useRef(false);

  const openFullscreen = () => {
    setIsFullscreen(true);
    setFullscreenZoom(false);
    setTimeout(() => {
      try {
        if (fsContainerRef.current && !document.fullscreenElement && fsContainerRef.current.requestFullscreen) {
          fsContainerRef.current.requestFullscreen().catch(() => {});
        }
      } catch {
        // fallback to fixed full-viewport overlay
      }
    }, 30);
  };

  const closeFullscreen = () => {
    setIsFullscreen(false);
    setFullscreenZoom(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setActiveIdx(0);
  }, [safeImages.length, safeImages[0]]);

  useEffect(() => {
    if (!preferredImageUrl) return;
    const normalized = getSafeImageUrl(preferredImageUrl);
    const matchIdx = safeImages.findIndex((img) => img === normalized);
    if (matchIdx >= 0) {
      setActiveIdx(matchIdx);
    }
  }, [preferredImageUrl, safeImages]);

  useEffect(() => {
    setIsAutoplay(defaultAutoPlay);
  }, [defaultAutoPlay]);

  // Autoplay is reserved for the fullscreen viewer.
  useEffect(() => {
    if (!isFullscreen || safeImages.length <= 1 || !isAutoplay || isFullscreenHovered) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % safeImages.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [safeImages.length, isAutoplay, isFullscreen, isFullscreenHovered]);

  // Keyboard support in fullscreen modal
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFullscreen();
      if (e.key === 'ArrowRight') setActiveIdx((prev) => (prev + 1) % safeImages.length);
      if (e.key === 'ArrowLeft') setActiveIdx((prev) => (prev - 1 + safeImages.length) % safeImages.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, safeImages.length]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!enableZoomOnHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const effectiveAnim = animationMode || (enableZoomOnHover ? 'zoom-hover' : 'none');
  const zoomActive = Boolean(enableZoomOnHover);
  const currentUrl = safeImages[activeIdx] || safeImages[0];
  const imgFitClass = objectFit === 'contain' ? 'object-contain p-4 bg-white' : 'object-cover object-center';
  const resolvedDesktopHeightPx =
    desktopHeightPx && Number.isFinite(Number(desktopHeightPx))
      ? Math.min(800, Math.max(320, Number(desktopHeightPx)))
      : null;
  const useFloatingDots = showFloatingDots || displayMode === 'floating-dots';
  const effectiveShowThumbs =
    showThumbnails &&
    !useFloatingDots &&
    displayMode !== 'single' &&
    displayMode !== 'grid-2x2' &&
    safeImages.length > 1;

  const thumbnailButtons = effectiveShowThumbs && (
    <div
      className={
        displayMode === 'thumbnails-left'
          ? 'flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0 sm:w-20 shrink-0'
          : 'flex gap-2.5 overflow-x-auto pb-1'
      }
    >
      {safeImages.map((imgUrl, idx) => (
        <button
          key={`${imgUrl}-${idx}`}
          type="button"
          onClick={() => setActiveIdx(idx)}
          className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 flex-shrink-0 bg-neutral-100 transition cursor-pointer ${
            activeIdx === idx
              ? 'border-[var(--royal-primary)] shadow-md'
              : 'border-neutral-200 opacity-70 hover:opacity-100'
          }`}
        >
          <img src={imgUrl} alt="" className="w-full h-full object-cover object-center" />
        </button>
      ))}
    </div>
  );

  return (
    <div className={wrapperClassName}>
      {displayMode === 'grid-2x2' ? (
        <div className="relative">
          {badgeOverlay}
          <div className={`grid ${safeImages.length > 1 ? 'grid-cols-2 gap-3' : 'grid-cols-1'}`}>
            {safeImages.slice(0, 4).map((imgUrl, idx) => (
              <div
                key={`${imgUrl}-grid-${idx}`}
                onClick={() => {
                  setActiveIdx(idx);
                  openFullscreen();
                }}
                className={`relative ${safeImages.length === 1 ? heightClassName : 'h-[240px] sm:h-[280px]'} ${roundedClassName} overflow-hidden bg-neutral-100 ${borderClassName} cursor-zoom-in group`}
              >
                <img
                  src={imgUrl}
                  alt={`${alt} ${idx + 1}`}
                  className={`w-full h-full ${imgFitClass} ${
                    effectiveAnim === 'zoom-hover'
                      ? 'group-hover:scale-110 transition-transform duration-300'
                      : effectiveAnim === 'slide'
                      ? 'group-hover:translate-x-1 transition-transform duration-300'
                      : ''
                  }`}
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div
          className={
            displayMode === 'thumbnails-left' && effectiveShowThumbs
              ? 'flex flex-col-reverse sm:flex-row gap-3 items-start h-full w-full'
              : effectiveShowThumbs
              ? 'space-y-3 w-full'
              : 'h-full w-full'
          }
        >
          {displayMode === 'thumbnails-left' && thumbnailButtons}

          {/* Main Interactive Container */}
          <div
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => {
              setIsHovered(false);
              swipeStartXRef.current = null;
            }}
            onMouseMove={handleMouseMove}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement)?.closest('button')) return;
              swipeStartXRef.current = e.clientX;
              didDragRef.current = false;
            }}
            onPointerUp={(e) => {
              if (swipeStartXRef.current === null) return;
              const dx = e.clientX - swipeStartXRef.current;
              swipeStartXRef.current = null;
              if (Math.abs(dx) > 40 && safeImages.length > 1) {
                didDragRef.current = true;
                if (dx < 0) setActiveIdx((prev) => (prev + 1) % safeImages.length);
                else setActiveIdx((prev) => (prev - 1 + safeImages.length) % safeImages.length);
              }
            }}
            style={resolvedDesktopHeightPx ? { height: `${resolvedDesktopHeightPx}px` } : undefined}
            className={`relative flex-1 w-full ${resolvedDesktopHeightPx ? '' : heightClassName} ${roundedClassName} overflow-hidden bg-neutral-100 ${borderClassName} select-none group`}
          >
            <img
              key={effectiveAnim === 'fade' || effectiveAnim === 'slide' ? currentUrl : 'static-img'}
              src={currentUrl}
              alt={alt}
              onDragStart={(e) => e.preventDefault()}
              onClick={() => {
                if (didDragRef.current) {
                  didDragRef.current = false;
                  return;
                }
                openFullscreen();
              }}
              style={{
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                transform: zoomActive && isHovered ? 'scale(1.55)' : 'scale(1)',
              }}
              className={`w-full h-full ${imgFitClass} cursor-zoom-in transition-all duration-300 ease-out ${
                effectiveAnim === 'fade'
                  ? 'animate-in fade-in duration-500'
                  : effectiveAnim === 'slide'
                  ? 'animate-in fade-in slide-in-from-right-4 duration-300'
                  : ''
              }`}
            />

            {badgeOverlay}

            {/* Top-end Controls: Autoplay Play/Pause + Fullscreen */}
            <div className="absolute top-3.5 end-3.5 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFullscreen();
                }}
                title={t('media_viewer.fullscreen')}
                className="w-9 h-9 rounded-full bg-white/95 hover:bg-[var(--royal-primary)] hover:text-[var(--royal-primary-text)] border border-neutral-200 text-neutral-800 shadow-sm flex items-center justify-center transition cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>

            {/* Left / Right Navigators */}
            {safeImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIdx((prev) => (prev - 1 + safeImages.length) % safeImages.length);
                  }}
                  aria-label="Image précédente"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-[var(--royal-primary)] hover:text-[var(--royal-primary-text)] border border-neutral-200 text-neutral-800 shadow-md flex items-center justify-center transition opacity-90 group-hover:opacity-100 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIdx((prev) => (prev + 1) % safeImages.length);
                  }}
                  aria-label="Image suivante"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-[var(--royal-primary)] hover:text-[var(--royal-primary-text)] border border-neutral-200 text-neutral-800 shadow-md flex items-center justify-center transition opacity-90 group-hover:opacity-100 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {useFloatingDots ? (
                  <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/85 backdrop-blur-md border border-white/70 shadow-lg">
                    {safeImages.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveIdx(idx);
                        }}
                        aria-label={`Image ${idx + 1}`}
                        aria-current={activeIdx === idx}
                        className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                          activeIdx === idx
                            ? 'w-6 bg-[var(--royal-primary)] shadow-sm'
                            : 'w-2 bg-slate-400/70 hover:bg-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="absolute bottom-3 right-3.5 z-20 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-mono font-bold">
                    {activeIdx + 1} / {safeImages.length}
                  </div>
                )}
              </>
            )}
          </div>

          {displayMode !== 'thumbnails-left' && thumbnailButtons}
        </div>
      )}

      {/* True Full-Viewport Fullscreen Viewer */}
      {isFullscreen && (
        <div
          ref={fsContainerRef}
          role="dialog"
          aria-modal="true"
          aria-label={alt || 'Aperçu Galerie Plein Écran'}
          className="fixed inset-0 z-[99999] bg-white flex flex-col justify-between p-4 sm:p-6 select-none"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 border-b border-[#E6E1D6] pb-3 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-[#1D232E] truncate">{alt || 'Aperçu Galerie'}</h3>
              <p className="text-[11px] font-mono text-slate-500">
                Image {activeIdx + 1} / {safeImages.length}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {safeImages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setIsAutoplay((p) => !p)}
                  title={isAutoplay ? 'Pause (3s)' : 'Lecture auto (3s)'}
                  className="px-3.5 py-2 rounded-full border border-[#E6E1D6] bg-white hover:bg-[var(--royal-primary)] hover:text-[var(--royal-primary-text)] text-[#1D232E] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  {isAutoplay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isAutoplay ? 'Pause' : 'Lecture'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setFullscreenZoom((z) => !z)}
                title="Zoom 2×"
                className={`px-3.5 py-2 rounded-full border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  fullscreenZoom
                    ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)] border-[var(--royal-primary)]'
                    : 'bg-white border-[#E6E1D6] text-[#1D232E] hover:bg-neutral-50'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>{fullscreenZoom ? 'Zoom 2×' : 'Zoomer'}</span>
              </button>
              <button
                type="button"
                onClick={closeFullscreen}
                className="px-4 py-2 rounded-full border border-neutral-300 bg-[#F8F9FA] hover:bg-neutral-200 text-xs font-bold text-[#1D232E] transition cursor-pointer"
              >
                Fermer (Esc)
              </button>
            </div>
          </div>

          {/* Fullscreen Image Stage */}
          <div
            onMouseEnter={() => setIsFullscreenHovered(true)}
            onMouseLeave={() => setIsFullscreenHovered(false)}
            onMouseMove={(e) => {
              if (!fullscreenZoom) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
              setFsZoomOrigin({ x, y });
            }}
            className="relative flex-1 flex items-center justify-center overflow-hidden my-3 rounded-2xl bg-[#F8F9FA] border border-[#E6E1D6]"
          >
            {safeImages.length > 1 && (
              <button
                type="button"
                onClick={() => setActiveIdx((prev) => (prev - 1 + safeImages.length) % safeImages.length)}
                className="absolute left-4 z-20 w-11 h-11 rounded-full bg-white/95 hover:bg-[var(--royal-primary)] hover:text-[var(--royal-primary-text)] border border-[#E6E1D6] text-[#1D232E] shadow-md flex items-center justify-center transition cursor-pointer"
                aria-label="Image précédente"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={currentUrl}
              alt={alt}
              onClick={() => setFullscreenZoom((z) => !z)}
              style={{
                transformOrigin: `${fsZoomOrigin.x}% ${fsZoomOrigin.y}%`,
                transform: fullscreenZoom ? 'scale(2)' : 'scale(1)',
              }}
              className={`max-h-[78vh] max-w-[90vw] object-contain transition-transform duration-200 ${
                fullscreenZoom ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            />

            {safeImages.length > 1 && (
              <button
                type="button"
                onClick={() => setActiveIdx((prev) => (prev + 1) % safeImages.length)}
                className="absolute right-4 z-20 w-11 h-11 rounded-full bg-white/95 hover:bg-[var(--royal-primary)] hover:text-[var(--royal-primary-text)] border border-[#E6E1D6] text-[#1D232E] shadow-md flex items-center justify-center transition cursor-pointer"
                aria-label="Image suivante"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Dots */}
          {safeImages.length > 1 && (
            <div className="flex items-center justify-center gap-2.5 pt-1 shrink-0">
              {safeImages.map((_, idx) => (
                <button
                  key={`fs-${idx}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`Afficher l’image ${idx + 1}`}
                  aria-current={activeIdx === idx}
                  className={`h-2.5 rounded-full shrink-0 transition-all cursor-pointer ${
                    activeIdx === idx
                      ? 'w-8 bg-[var(--royal-primary)] shadow-sm'
                      : 'w-2.5 bg-slate-400/70 hover:bg-slate-600'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
