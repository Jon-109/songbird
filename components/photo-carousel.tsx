"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

export type CarouselPhoto = { src: string; alt: string; objectPosition?: string };

const AUTOPLAY_MS = 3600;

export function PhotoCarousel({ photos, compact = false }: { photos: CarouselPhoto[]; compact?: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const interactingRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [perView, setPerView] = useState(compact ? 2 : 3);
  const [activePage, setActivePage] = useState(0);
  const [firstVisiblePhoto, setFirstVisiblePhoto] = useState(0);

  const getMetrics = useCallback(() => {
    const track = trackRef.current;
    const slide = track?.children[0] as HTMLElement | undefined;
    if (!track || !slide) return { stepSize: 0, visible: 3, maxScroll: 0 };
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const stepSize = slide.getBoundingClientRect().width + gap;
    const visible = stepSize > 0 ? Math.max(1, Math.round((track.clientWidth + gap) / stepSize)) : 3;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    return { stepSize, visible, maxScroll };
  }, []);

  useEffect(() => {
    const sync = () => {
      const { visible } = getMetrics();
      setPerView(visible);
    };
    sync();
    window.addEventListener("resize", sync, { passive: true });
    return () => window.removeEventListener("resize", sync);
  }, [getMetrics]);

  const pageCount = Math.max(1, Math.ceil(photos.length / perView));
  const photoRangeStart = firstVisiblePhoto + 1;
  const photoRangeEnd = Math.min(firstVisiblePhoto + perView, photos.length);

  const scrollToPage = useCallback(
    (page: number) => {
      const track = trackRef.current;
      if (!track) return;
      const { stepSize, visible, maxScroll } = getMetrics();
      if (stepSize <= 0) return;
      const totalPages = Math.max(1, Math.ceil(photos.length / visible));
      const clamped = ((page % totalPages) + totalPages) % totalPages;
      const targetLeft = clamped === totalPages - 1 ? maxScroll : Math.min(clamped * visible * stepSize, maxScroll);
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: targetLeft, behavior: reducedMotion ? "instant" : "smooth" });
      setActivePage(clamped);
    },
    [getMetrics, photos.length],
  );

  const advancePage = useCallback(
    () => {
      const track = trackRef.current;
      if (!track) return;
      const { stepSize, visible, maxScroll } = getMetrics();
      if (stepSize <= 0 || maxScroll <= 0) return;
      const totalPages = Math.max(1, Math.ceil(photos.length / visible));
      const current = track.scrollLeft >= maxScroll - 1
        ? totalPages - 1
        : Math.round(track.scrollLeft / (visible * stepSize));
      scrollToPage(current + 1);
    },
    [getMetrics, photos.length, scrollToPage],
  );

  useEffect(() => {
    if (photos.length <= perView) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (interactingRef.current || document.hidden) return;
      advancePage();
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [photos.length, perView, advancePage]);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  const holdInteraction = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    interactingRef.current = true;
    resumeTimer.current = setTimeout(() => {
      interactingRef.current = false;
    }, 5000);
  };

  const onScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const { stepSize, visible, maxScroll } = getMetrics();
    if (stepSize <= 0) return;
    if (compact) {
      const first = Math.round(track.scrollLeft / stepSize);
      setFirstVisiblePhoto(Math.max(0, Math.min(first, photos.length - visible)));
    }
    const totalPages = Math.max(1, Math.ceil(photos.length / visible));
    if (maxScroll > 0 && track.scrollLeft >= maxScroll - 12) {
      setActivePage(totalPages - 1);
      return;
    }
    const pageWidth = visible * stepSize;
    const page = pageWidth > 0 ? Math.round(track.scrollLeft / pageWidth) : 0;
    setActivePage(Math.min(Math.max(0, page), totalPages - 1));
  };

  if (photos.length === 0) return null;

  return (
    <div className="min-w-0" onPointerDown={holdInteraction} onTouchStart={holdInteraction}>
      <div
        ref={trackRef}
        onScroll={onScroll}
        className={`flex snap-x snap-mandatory overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${compact ? "gap-3" : "gap-3 sm:gap-5"}`}
      >
        {photos.map((photo, idx) => (
          <div
            key={photo.src}
            className={`group relative shrink-0 snap-start overflow-hidden border border-slate-200/80 shadow-sm ring-1 ring-slate-950/5 ${
              compact
                ? "aspect-[4/3] w-[calc((100%-0.75rem)/2)] rounded-xl bg-white"
                : "aspect-[16/10] w-full rounded-2xl bg-slate-100 sm:aspect-[4/3] sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]"
            }`}
          >
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              preload={!compact && idx < 3}
              sizes={compact ? "(min-width: 1024px) 33vw, 50vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
              style={photo.objectPosition ? { objectPosition: photo.objectPosition } : undefined}
              className={compact ? "object-contain" : "object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out motion-safe:group-hover:scale-[1.03]"}
            />
            {!compact && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/35 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />}
          </div>
        ))}
      </div>

      {pageCount > 1 && (
        <div className="mt-2 flex items-center justify-center gap-2 sm:mt-4">
          {Array.from({ length: pageCount }).map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Show photo set ${index + 1} of ${pageCount}`}
              aria-current={index === activePage}
              onClick={() => {
                holdInteraction();
                scrollToPage(index);
              }}
              className={`hidden h-2 rounded-full transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:block ${
                index === activePage
                  ? "w-8 bg-blue-900"
                  : "w-2.5 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          ))}
          <span className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-500 sm:ml-2">
            {compact
              ? `Photos ${photoRangeStart}–${photoRangeEnd} of ${photos.length}`
              : `${Math.min(activePage + 1, pageCount)} / ${pageCount}`}
          </span>
        </div>
      )}
    </div>
  );
}
