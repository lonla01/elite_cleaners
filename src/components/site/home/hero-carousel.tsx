"use client";

import { useEffect, useState, useSyncExternalStore, type FocusEvent, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

export type HeroSlide = { id: string; title: string; content: ReactNode; image: ReactNode };

/** Time each slide stays on screen while the carousel rotates by itself. */
const AUTOPLAY_MS = 4200;

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const subscribeReducedMotion = (onChange: () => void) => {
  const mql = window.matchMedia(reducedMotionQuery);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
};

/**
 * Auto-rotating hero carousel: each slide slides in from the right every few seconds. There are
 * no arrows or slide pickers; the only control is a pause/play button (WCAG 2.2.2). Rotation
 * pauses while the pointer is over the carousel or focus is inside it, and starts paused when
 * the visitor prefers reduced motion. Inactive slides are `inert`, so they are hidden from
 * keyboard and assistive technology.
 */
export function HeroCarousel({
  slides,
  label,
  imagesOnly = false,
}: {
  slides: HeroSlide[];
  /** Accessible name of the carousel. Defaults to the homepage's "Featured services". */
  label?: string;
  /** Photos without text: no readability gradients, and not pulled up under the header. */
  imagesOnly?: boolean;
}) {
  const t = useTranslations("Carousel");
  // `previous` is the slide sliding out (null before the first move).
  const [{ active, previous }, setNav] = useState<{ active: number; previous: number | null }>({
    active: 0,
    previous: null,
  });
  // null until the visitor presses pause/play; until then reduced-motion users start paused.
  // The server snapshot is "reduced", so nothing rotates before hydration.
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => true,
  );
  const playing = userPlaying ?? !reducedMotion;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const total = slides.length;
  const rotating = playing && !hovered && !focused && total > 1;

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => {
      setNav({ active: (active + 1) % total, previous: active });
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [rotating, active, total]);

  const onBlur = (e: FocusEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label ?? t("label")}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
      className={cn(
        "dark-surface relative isolate overflow-hidden bg-navy-900",
        // The homepage hero is pulled up under its translucent header (see HeaderShell).
        !imagesOnly && "-mt-(--header-height)",
      )}
    >
      <div
        aria-live={rotating ? "off" : "polite"}
        className={cn(
          "relative",
          imagesOnly
            ? "min-h-[34rem] sm:min-h-[38rem] lg:min-h-[min(46rem,calc(100svh-var(--header-height)))]"
            : "min-h-[36rem] sm:min-h-[40rem] lg:min-h-[max(44rem,100svh)]",
        )}
      >
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={t("slide", { current: i + 1, total })}
            aria-current={i === active ? "true" : undefined}
            inert={i !== active}
            className={cn(
              "absolute inset-0 motion-reduce:animate-none",
              i === active
                ? previous !== null && "animate-slide-in-next"
                : i === previous
                  ? "pointer-events-none animate-slide-out-next motion-reduce:invisible"
                  : "pointer-events-none invisible",
            )}
          >
            {slide.image}
            {!imagesOnly && (
              <>
                <div
                  aria-hidden
                  className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/60 to-navy-950/30 md:from-navy-950/85 md:via-navy-950/35 md:to-navy-950/5"
                />
                <div
                  aria-hidden
                  className="absolute inset-0 hidden bg-gradient-to-r from-navy-950/75 via-navy-950/30 to-transparent md:block"
                />
                <div className="relative mx-auto flex h-full max-w-(--container-site) items-end px-(--spacing-gutter) pt-24 pb-36 sm:pb-40">
                  <div className="max-w-2xl space-y-6">{slide.content}</div>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="absolute inset-x-0 bottom-0">
        <div className="mx-auto flex max-w-(--container-site) justify-end px-(--spacing-gutter) pb-10">
          <button
            type="button"
            onClick={() => setUserPlaying(!playing)}
            aria-label={playing ? t("pause") : t("play")}
            className={cn(
              "inline-flex size-11 items-center justify-center rounded-full border border-ivory/30 text-ivory transition-colors hover:border-ivory",
              // Without the gradients, a dark backing keeps the button visible on light photos.
              imagesOnly && "bg-navy-950/60 backdrop-blur-sm",
            )}
          >
            {playing ? (
              <Pause aria-hidden className="size-4" strokeWidth={1.5} />
            ) : (
              <Play aria-hidden className="size-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
