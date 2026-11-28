"use client";

import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "../../lib/utils";
import {
  clamp,
  createWall,
  finite,
  kindAt,
  type Controller,
  type Settings,
  type TumbleWallEntrance,
  type TumbleWallFrame,
  type TumbleWallItem,
  type TumbleWallShape,
} from "./tumble-wall-controller";

export type {
  TumbleWallEntrance,
  TumbleWallFrame,
  TumbleWallItem,
  TumbleWallShape,
} from "./tumble-wall-controller";

export interface TumbleWallHandle {
  isSettled: () => boolean;
  drop: () => void;
  shake: (strength?: number) => void;
  pop: (x: number, y: number, strength?: number) => void;
}

export interface TumbleWallProps {
  items?: TumbleWallItem[];
  renderItem?: (item: TumbleWallItem, index: number) => ReactNode;
  count?: number;
  shape?: TumbleWallShape;
  size?: number;
  sizeVariance?: number;
  fill?: number;
  radius?: number;
  frame?: TumbleWallFrame;
  frameWidth?: number;
  frameColor?: string;
  textColor?: string;
  backgroundColor?: string;
  shadow?: number;
  showTitles?: boolean;
  monochrome?: boolean;
  hoverScale?: number;
  gravity?: number;
  gravityX?: number;
  bounce?: number;
  friction?: number;
  airFriction?: number;
  spin?: number;
  drift?: number;
  entrance?: TumbleWallEntrance;
  stagger?: number;
  draggable?: boolean;
  dragStiffness?: number;
  throwStrength?: number;
  popForce?: number;
  contain?: boolean;
  paused?: boolean;
  ariaLabel?: string;
  onSelect?: (item: TumbleWallItem, index: number) => void;
  className?: string;
  style?: CSSProperties;
}

const SHAPES: TumbleWallShape[] = ["circle", "square", "card", "chip", "mixed"];
const FRAMES: TumbleWallFrame[] = ["none", "border", "polaroid"];
const ENTRANCES: TumbleWallEntrance[] = ["rain", "burst", "drop", "none"];

const defaultItems: TumbleWallItem[] = [
  {
    src: "https://pro.reactbits.dev/demo-media/portrait-sienna.webp",
    alt: "Studio portrait with short natural hair and a burnt-orange top",
    title: "Sienna",
  },
  {
    src: "https://pro.reactbits.dev/demo-media/portrait-indigo.webp",
    alt: "Studio portrait with short dark hair and a cobalt jacket",
    title: "Indigo",
  },
  {
    src: "https://pro.reactbits.dev/demo-media/portrait-olive.webp",
    alt: "Studio portrait with a dark bob and an olive top",
    title: "Olive",
  },
  {
    src: "https://pro.reactbits.dev/demo-media/portrait-silver.webp",
    alt: "Studio portrait with cropped grey hair and a black shirt",
    title: "Silver",
  },
  {
    src: "https://pro.reactbits.dev/demo-media/portrait-ochre.webp",
    alt: "Studio portrait with curly dark hair and an ochre knit",
    title: "Ochre",
  },
  {
    src: "https://pro.reactbits.dev/demo-media/portrait-rose.webp",
    alt: "Studio portrait with curly red hair and burgundy clothing",
    title: "Rose",
  },
  {
    src: "https://pro.reactbits.dev/demo-media/portrait-teal.webp",
    alt: "Studio portrait with a shaved head and a teal jacket",
    title: "Teal",
  },
  {
    src: "https://pro.reactbits.dev/demo-media/portrait-pearl.webp",
    alt: "Studio portrait with long black hair and an ivory shirt",
    title: "Pearl",
  },
];

const subscribeToMotion = (notify: () => void) => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

const readMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const shadowOf = (amount: number) =>
  amount <= 0
    ? "none"
    : `0 1px 1.5px rgb(0 0 0 / ${(0.16 * amount).toFixed(3)}), 0 4px 8px -2px rgb(0 0 0 / ${(0.16 * amount).toFixed(3)}), 0 12px 26px -8px rgb(0 0 0 / ${(0.3 * amount).toFixed(3)})`;

const liftOf = (amount: number) => {
  const a = Math.max(amount, 0.4);
  return `0 22px 40px -12px rgb(0 0 0 / ${(0.42 * a).toFixed(3)}), 0 8px 16px -6px rgb(0 0 0 / ${(0.2 * a).toFixed(3)})`;
};

const visuallyHidden: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
};

export const TumbleWall = forwardRef<TumbleWallHandle, TumbleWallProps>(
  function TumbleWall(
    {
      items = defaultItems,
      renderItem,
      count = 24,
      shape = "circle",
      size = 116,
      sizeVariance = 0.4,
      fill = 0.4,
      radius = 18,
      frame = "none",
      frameWidth = 6,
      frameColor = "#FFFFFF",
      textColor = "#0A0A0A",
      backgroundColor = "transparent",
      shadow = 0.5,
      showTitles = true,
      monochrome = false,
      hoverScale = 1.06,
      gravity = 1,
      gravityX = 0,
      bounce = 0.32,
      friction = 0.3,
      airFriction = 0.012,
      spin = 0.5,
      drift = 0,
      entrance = "rain",
      stagger = 55,
      draggable = true,
      dragStiffness = 0.2,
      throwStrength = 1,
      popForce = 1,
      contain = true,
      paused = false,
      ariaLabel = "Photo pile",
      onSelect,
      className,
      style,
    },
    ref,
  ) {
    const stageRef = useRef<HTMLDivElement>(null);
    const tipRef = useRef<HTMLDivElement>(null);
    const controllerRef = useRef<Controller | null>(null);
    const reduced = useSyncExternalStore(subscribeToMotion, readMotion, () => false);
    const hintId = useId();
    const source = items;
    const total = source.length
      ? clamp(Math.round(finite(count, 24)), 1, 80)
      : 0;
    const safeShape = SHAPES.includes(shape) ? shape : "circle";
    const safeFrame = FRAMES.includes(frame) ? frame : "none";
    const safeEntrance = ENTRANCES.includes(entrance) ? entrance : "rain";

    const settings: Settings = {
      items: source,
      count: total,
      shape: safeShape,
      size,
      sizeVariance,
      fill,
      radius,
      frame: safeFrame,
      frameWidth,
      showTitles,
      hoverScale,
      gravity,
      gravityX,
      bounce,
      friction,
      airFriction,
      spin,
      drift,
      entrance: safeEntrance,
      stagger,
      draggable,
      dragStiffness,
      throwStrength,
      popForce,
      contain,
      paused,
      reduced,
    };
    const settingsRef = useRef(settings);
    const pickRef = useRef((index: number) => {
      onSelect?.(source[index % source.length], index);
    });

    useEffect(() => {
      settingsRef.current = settings;
      pickRef.current = (index: number) => {
        if (source.length) onSelect?.(source[index % source.length], index);
      };
      controllerRef.current?.sync();
    });

    useEffect(() => {
      const stage = stageRef.current;
      const tip = tipRef.current;
      if (!stage || !tip) return;
      const controller = createWall(stage, tip, settingsRef, pickRef);
      controllerRef.current = controller;
      return () => {
        controller.destroy();
        controllerRef.current = null;
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        isSettled: () => controllerRef.current?.isSettled() ?? false,
        drop: () => controllerRef.current?.drop(),
        shake: (strength?: number) => controllerRef.current?.shake(strength),
        pop: (x: number, y: number, strength?: number) =>
          controllerRef.current?.pop(x, y, strength),
      }),
      [],
    );

    const backgroundValue = backgroundColor.trim().toLowerCase();
    const transparent =
      backgroundValue === "transparent" || backgroundValue === "";
    const shadowAmount = clamp(finite(shadow, 0.5), 0, 1);
    const placeholder = "color-mix(in oklch, currentColor 10%, transparent)";
    const chipPlaceholder = `color-mix(in oklch, ${textColor} 12%, transparent)`;
    const imageStyle: CSSProperties = {
      display: "block",
      width: "100%",
      height: "100%",
      objectFit: "cover",
      opacity: 0,
      transition: "opacity 0.5s ease, filter 0.45s ease",
      filter: monochrome ? "grayscale(var(--tw-mono, 1))" : undefined,
      pointerEvents: "none",
      userSelect: "none",
    };
    const liftStyle: CSSProperties = {
      position: "absolute",
      inset: 0,
      zIndex: -1,
      borderRadius: "inherit",
      boxShadow: liftOf(shadowAmount),
      opacity: "var(--tw-lift, 0)",
      transition: "opacity 0.3s ease",
      pointerEvents: "none",
    };

    const nodes: ReactNode[] = [];
    for (let index = 0; index < total; index += 1) {
      const item = source[index % source.length];
      const custom = renderItem?.(item, index);
      const kind = kindAt(safeShape, index);
      const label = item.title ?? item.alt ?? "";
      const name =
        [item.title, item.alt].filter(Boolean).join(", ") || `Item ${index + 1}`;
      const chip = kind === "chip";
      const framed = !chip && safeFrame !== "none";
      const caption =
        safeFrame === "polaroid" && kind !== "circle" && showTitles && item.title;
      const itemStyle: CSSProperties = {
        position: "absolute",
        left: 0,
        top: 0,
        boxSizing: "border-box",
        display: chip ? "flex" : "block",
        alignItems: chip ? "center" : undefined,
        gap: chip && item.src ? "calc(var(--tw-f, 13px) * 0.62)" : undefined,
        width: chip ? "var(--tw-w, max-content)" : "var(--tw-w, 0px)",
        height: "var(--tw-h, 0px)",
        margin: 0,
        padding: chip
          ? item.src
            ? "0 calc(var(--tw-f, 13px) * 1.1) 0 var(--tw-p, 4px)"
            : "0 calc(var(--tw-f, 13px) * 1.1) 0 calc(var(--tw-f, 13px) * 1.15)"
          : framed
            ? "var(--tw-fw, 0px) var(--tw-fw, 0px) var(--tw-b, 0px)"
            : 0,
        border: 0,
        borderRadius: "var(--tw-r, 0px)",
        background: chip || framed ? frameColor : "none",
        color: "inherit",
        font: "inherit",
        fontSize: chip ? "var(--tw-f, 13px)" : undefined,
        fontWeight: chip ? 500 : undefined,
        lineHeight: chip ? 1 : undefined,
        letterSpacing: chip ? "-0.01em" : undefined,
        whiteSpace: chip ? "nowrap" : undefined,
        textAlign: "left",
        textDecoration: "none",
        cursor: draggable ? "grab" : "pointer",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTapHighlightColor: "transparent",
        visibility: "hidden",
        willChange: "transform",
        boxShadow: shadowOf(shadowAmount),
      };
      const content = chip ? (
        <>
          {item.src ? (
            <span
              style={{
                position: "relative",
                flex: "none",
                width: "calc(var(--tw-h, 40px) - var(--tw-p, 4px) * 2)",
                height: "calc(var(--tw-h, 40px) - var(--tw-p, 4px) * 2)",
                borderRadius: "50%",
                overflow: "hidden",
                background: chipPlaceholder,
                pointerEvents: "none",
              }}
            >
              <img
                src={item.src}
                alt=""
                draggable={false}
                decoding="async"
                style={imageStyle}
              />
            </span>
          ) : null}
          <span
            style={{
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: textColor,
              pointerEvents: "none",
            }}
          >
            {label}
          </span>
          <span aria-hidden="true" style={liftStyle} />
        </>
      ) : (
        <>
          <span
            style={{
              position: "relative",
              display: "block",
              width: "100%",
              height: "100%",
              overflow: "hidden",
              borderRadius: "var(--tw-ri, 0px)",
              background: item.src ? placeholder : frameColor,
              pointerEvents: "none",
            }}
          >
            {custom ?? (item.src ? (
              <img
                src={item.src}
                alt=""
                draggable={false}
                decoding="async"
                style={imageStyle}
              />
            ) : (
              <span
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: "100%",
                  height: "100%",
                  padding: "0 10%",
                  boxSizing: "border-box",
                  color: textColor,
                  fontSize: "calc(var(--tw-w, 100px) * 0.12)",
                  fontWeight: 500,
                  lineHeight: 1.15,
                  textAlign: "center",
                }}
              >
                {label}
              </span>
            ))}
            {safeFrame === "none" ? (
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "inherit",
                  boxShadow:
                    "inset 0 0 0 1px color-mix(in oklch, currentColor 14%, transparent)",
                }}
              />
            ) : null}
          </span>
          {caption ? (
            <span
              style={{
                position: "absolute",
                left: "var(--tw-fw, 0px)",
                right: "var(--tw-fw, 0px)",
                bottom: 0,
                height: "var(--tw-b, 0px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                color: textColor,
                opacity: 0.72,
                fontSize: "var(--tw-f, 12px)",
                fontWeight: 500,
                letterSpacing: "-0.01em",
                whiteSpace: "nowrap",
                pointerEvents: "none",
              }}
            >
              {item.title}
            </span>
          ) : null}
          <span aria-hidden="true" style={liftStyle} />
        </>
      );
      const shared = {
        "data-tw-item": index,
        "data-tw-title": item.title ?? "",
        "data-tw-label": chip ? label : undefined,
        "aria-label": name,
        "aria-describedby": hintId,
        draggable: false,
        style: itemStyle,
      };
      nodes.push(
        item.href ? (
          <a key={index} href={item.href} {...shared}>
            {content}
          </a>
        ) : (
          <button key={index} type="button" {...shared}>
            {content}
          </button>
        ),
      );
    }

    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn(
          "relative isolate h-full min-h-[360px] w-full overflow-hidden",
          className,
        )}
        style={{
          backgroundColor: transparent ? undefined : backgroundColor,
          ...style,
        }}
      >
        <div
          ref={stageRef}
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 0,
            overflow: "hidden",
            touchAction: "pan-y",
          }}
        >
          {nodes}
        </div>
        <div
          ref={tipRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            zIndex: 1,
            padding: "5px 9px",
            borderRadius: 8,
            background: frameColor,
            color: textColor,
            fontSize: 12,
            lineHeight: "16px",
            fontWeight: 500,
            letterSpacing: "-0.005em",
            whiteSpace: "nowrap",
            pointerEvents: "none",
            opacity: 0,
            transition: "opacity 0.18s ease",
            boxShadow: "0 6px 18px -6px rgb(0 0 0 / 0.35)",
            willChange: "transform, opacity",
          }}
        />
        <span id={hintId} style={visuallyHidden}>
          {draggable ? "Drag to throw. Arrow keys nudge." : "Arrow keys nudge."}
        </span>
      </div>
    );
  },
);

TumbleWall.displayName = "TumbleWall";

export default TumbleWall;

