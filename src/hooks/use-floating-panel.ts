import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

type Point = { x: number; y: number };
type Mode = "expanded" | "collapsed";
type Drag = { pointer: number; start: Point; origin: Point; moved: boolean };
const EDGE = 12;

export function useFloatingPanel(expanded: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const mode: Mode = expanded ? "expanded" : "collapsed";
  const positions = useRef<Record<Mode, Point | null>>({ expanded: null, collapsed: null });
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [position, setPosition] = useState<Point | null>(null);
  const [dragging, setDragging] = useState(false);

  function place(point: Point) {
    const element = ref.current;
    if (!element) return;
    const { width, height } = element.getBoundingClientRect();
    const next = {
      x: Math.max(EDGE, Math.min(point.x, Math.max(EDGE, window.innerWidth - width - EDGE))),
      y: Math.max(EDGE, Math.min(point.y, Math.max(EDGE, window.innerHeight - height - EDGE))),
    };
    positions.current[mode] = next;
    setPosition(next);
  }

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const fit = () => {
      const rect = element.getBoundingClientRect();
      const saved = positions.current[mode];
      place(saved ?? {
        x: mode === "expanded" && window.innerWidth >= 768 ? window.innerWidth - rect.width - 20 : 20,
        y: window.innerHeight - rect.height - 20,
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    window.addEventListener("resize", fit);
    return () => { observer.disconnect(); window.removeEventListener("resize", fit); };
  }, [mode]);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || !event.isPrimary || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    suppressClick.current = false;
    drag.current = { pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, origin: { x: rect.left, y: rect.top }, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    const dx = event.clientX - current.start.x;
    const dy = event.clientY - current.start.y;
    if (!current.moved && Math.hypot(dx, dy) < 4) return;
    current.moved = true;
    setDragging(true);
    place({ x: current.origin.x + dx, y: current.origin.y + dy });
  }

  function endDrag(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    suppressClick.current = current.moved;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const delta = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[event.key];
    const element = ref.current;
    if (!delta || !element) return;
    event.preventDefault();
    const rect = element.getBoundingClientRect();
    place({ x: rect.left + (delta[0] ?? 0), y: rect.top + (delta[1] ?? 0) });
  }

  function consumeDrag() {
    const moved = suppressClick.current;
    suppressClick.current = false;
    return moved;
  }

  const style: CSSProperties | undefined = position ? { left: position.x, top: position.y, bottom: "auto" } : undefined;
  return { ref, style, dragging, consumeDrag, handleProps: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag, onKeyDown } };
}