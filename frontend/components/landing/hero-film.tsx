"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Pause, Play } from "lucide-react";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import {
  BadgeScene,
  ExploreScene,
  LogoScene,
  VoyageScene,
} from "./hero-scenes";
import {
  CHAPTERS,
  FRAMES,
  show,
  STILL,
  type CursorTarget,
  type Frame,
  type SceneId,
} from "./hero-timeline";
import { LessonScene } from "./lesson-demo";

const SCENES: [SceneId, (p: { frame: Frame }) => ReactNode][] = [
  ["logo", LogoScene],
  ["explore", ExploreScene],
  ["lesson", LessonScene],
  ["badge", BadgeScene],
  ["voyage", VoyageScene],
];

/** Steps through FRAMES while playing. */
function useLoop(playing: boolean) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(
      () => setStep((s) => (s + 1) % FRAMES.length),
      FRAMES[step].hold,
    );
    return () => clearTimeout(t);
  }, [playing, step]);
  return step;
}

/** Where on a target the cursor's tip lands, relative to the stage. */
function aim(stage: HTMLElement, target: CursorTarget) {
  const el = stage.querySelector<HTMLElement>(
    `[data-cursor-target="${target}"]`,
  );
  if (!el) return null;
  const s = stage.getBoundingClientRect();
  // The film may be scaled to fit the screen: measure in its own pixels
  const k = s.width / stage.offsetWidth || 1;
  // The first line box, so a link that wraps is aimed at its words
  const r = el.getClientRects()[0] ?? el.getBoundingClientRect();
  const x = (r.left - s.left) / k;
  const y = (r.top - s.top) / k;
  const w = r.width / k;
  const h = r.height / k;
  return target === "rest"
    ? { x: x + w * 0.72, y: y + h * 0.8 }
    : { x: x + Math.min(w * 0.35, 150), y: y + h * 0.62 };
}

/**
 * The pretend learner's pointer: glides to each moment's target, presses and
 * sends out a ring on a click, and fades out between scenes that don't use
 * it. Measured from the real layout, so it lands on target at every width.
 */
function FilmCursor({
  stage,
  frame: f,
  step,
}: {
  stage: RefObject<HTMLDivElement | null>;
  frame: Frame;
  step: number;
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [pressed, setPressed] = useState(false);

  useLayoutEffect(() => {
    const el = stage.current;
    const target = f.cursor;
    if (!el || !target) return;
    const place = () => setAt(aim(el, target));
    place();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stage, f.cursor]);

  useEffect(() => {
    if (!f.click) return;
    setPressed(true);
    const t = setTimeout(() => setPressed(false), 180);
    return () => clearTimeout(t);
  }, [f.click, step]);

  if (!at) return null;
  return (
    <span
      data-testid="film-cursor"
      data-target={f.cursor ?? ""}
      className="pointer-events-none absolute top-0 left-0 z-10"
      style={{
        transform: `translate(${at.x}px, ${at.y}px)`,
        opacity: f.cursor ? 1 : 0,
        transition:
          "transform 750ms cubic-bezier(0.45, 0, 0.2, 1), opacity 300ms ease-out",
      }}
    >
      {f.click && (
        <span
          key={step}
          className="animate-ring-burst border-accent absolute -top-4 -left-4 h-8 w-8 rounded-full border-2"
        />
      )}
      <svg
        width="30"
        height="30"
        viewBox="0 0 24 24"
        className={cn(
          "absolute -top-[2.5px] -left-[3.75px] drop-shadow-md transition-transform duration-150",
          pressed && "scale-[0.82]",
        )}
        style={{ transformOrigin: "3.75px 2.5px" }}
      >
        <path
          d="M3 2v17.2l4.6-4.3 2.9 6.5 2.9-1.2-2.8-6.4h6.3z"
          fill="#0f172a"
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** Smallest the film is scaled to; below it the text gets too small to read. */
const MIN_SCALE = 0.6;

/**
 * Scales the film down so it fits the screen: on a phone the film alone fits
 * under the sticky header; from sm up it fits with the hero copy above it and
 * the chapters below it. Returns the scale and the film's unscaled height.
 */
function useFit(
  box: RefObject<HTMLDivElement | null>,
  film: RefObject<HTMLElement | null>,
  under: RefObject<HTMLDivElement | null>,
) {
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  useLayoutEffect(() => {
    const wrap = box.current;
    const figure = film.current;
    const below = under.current;
    if (!wrap || !figure || !below) return;
    const measure = () => {
      const height = figure.offsetHeight;
      if (!height) return;
      const header =
        document.querySelector<HTMLElement>("[data-site-header-stack]")
          ?.offsetHeight ?? 0;
      const phone = window.innerWidth < 640;
      const room = phone
        ? window.innerHeight - header - 24
        : window.innerHeight -
          (wrap.getBoundingClientRect().top + window.scrollY) -
          below.offsetHeight -
          40;
      setFit({
        height,
        scale: Math.min(1, Math.max(MIN_SCALE, room / height)),
      });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(figure);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [box, film, under]);
  return fit;
}

/**
 * The landing page's film, on a loop: the Odyssey boat, then each feature
 * acted out by a cursor (find a droplet, a check-in that teaches back, Mentor,
 * the streak and badge, a voyage). Every scene sits in one grid cell, so the
 * film is always the tallest scene's height and the page never jumps. Pause
 * is the only control; it stops off screen too, and reduced motion shows the
 * finished lesson still. The moving part is hidden from assistive tech, which
 * gets the story as one description.
 */
export function HeroFilm() {
  const reduce = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const { scale, height } = useFit(box, film, under);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) =>
      setOnScreen(entry.isIntersecting),
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const step = useLoop(!reduce && !paused && onScreen);
  const f = reduce ? STILL : FRAMES[step];

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[61.25rem]">
      {/* Holds the scaled film's height, so nothing below overlaps it */}
      <div
        ref={box}
        style={scale < 1 && height ? { height: height * scale } : undefined}
      >
        <figure
          ref={film}
          style={
            scale < 1
              ? { transform: `scale(${scale})`, transformOrigin: "top center" }
              : undefined
          }
          aria-labelledby="film-caption"
          aria-describedby="film-story"
          className="bg-raised overflow-hidden rounded-2xl border shadow-lg"
        >
          <p id="film-story" className="sr-only">
            Odyssey&rsquo;s boat sails off, and a learner searches Explore for
            data and opens a droplet. They pick a wrong answer to a check-in,
            and it explains why. They ask Mentor, which points to the paragraph
            without giving the answer. The right answer lights the day&rsquo;s
            streak and earns the droplet&rsquo;s badge, and their voyage moves
            on to the next island.
          </p>
          <div
            ref={stage}
            aria-hidden="true"
            data-testid="film-stage"
            data-scene={f.scene}
            className="relative grid"
          >
            {SCENES.map(([id, Scene]) => (
              <div
                key={id}
                data-testid={`scene-${id}`}
                style={show(f.scene === id)}
                className={cn(
                  "col-start-1 row-start-1 transition-[opacity,visibility,transform] duration-500 ease-out motion-reduce:transition-none",
                  f.scene !== id && "scale-[0.985]",
                )}
              >
                <Scene frame={f} />
              </div>
            ))}
            {!reduce && <FilmCursor stage={stage} frame={f} step={step} />}
          </div>
        </figure>
      </div>

      <div
        ref={under}
        className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2"
      >
        <ol
          aria-label="What the film shows"
          className="flex flex-wrap justify-center gap-2"
        >
          {CHAPTERS.map((c) => (
            <li
              key={c.id}
              data-active={f.chapter === c.id}
              className={cn(
                "text-meta rounded-full border px-3 py-1 font-semibold transition-colors duration-300",
                f.chapter === c.id
                  ? "border-accent bg-accent text-on-accent"
                  : "bg-raised text-muted",
              )}
            >
              {c.label}
            </li>
          ))}
        </ol>
        <div className="flex items-center gap-3">
          <p id="film-caption" className="sr-only">
            {reduce
              ? "A sample of Odyssey."
              : "A sample of Odyssey, playing on a loop."}
          </p>
          {!reduce && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Play the sample" : "Pause the sample"}
              className="text-meta text-muted hover:text-fg inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors"
            >
              {paused ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {paused ? "Play" : "Pause"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
