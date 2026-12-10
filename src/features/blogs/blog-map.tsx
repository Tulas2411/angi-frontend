"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapboxMap, Marker } from "mapbox-gl";
import { mapStyles } from "@/shared/maps/mapbox";
import {
  blogMapDays,
  blogMapCallouts,
  blogMapOpenSpots,
  blogMapSpotDishes,
  groupBlogMapStops,
  type BlogMapPlace,
} from "./blog-rules";
import "mapbox-gl/dist/mapbox-gl.css";

/** One dish of the shared roadmap, with the coordinates read from the restaurant API. */
export interface BlogMapStop {
  id: string;
  label: string;
  dayNumber: number;
  mealSlot: string;
  restaurantName: string;
  latitude: number;
  longitude: number;
}

const svgNs = "http://www.w3.org/2000/svg";

/**
 * The marker of one spot, drawn like a diagram: a dot on the spot and, for every dish eaten
 * there, a bent line (slant, then flat) to a label with the dish name and its days
 * ("N1, N3"), coloured by the first day. Long lists fold into a "+N món khác" label.
 *
 * The marker is open (lines and labels shown) or closed (a dot with the dish count); the
 * map decides which from the zoom. Lines grow out of the dot and labels follow, so the
 * change reads as the spot unfolding rather than labels popping in.
 */
function placePin(place: BlogMapPlace) {
  const pin = document.createElement("button");
  pin.type = "button";
  // Mapbox otherwise assigns role="img", overriding native button semantics.
  pin.setAttribute("role", "button");
  pin.className = "blog-map-spot";
  pin.dataset.state = "closed";

  const shown = place.dishes.slice(0, blogMapSpotDishes);
  const hidden = place.dishes.length - shown.length;
  const labels: { text: string; days: string | null; tone: string }[] =
    shown.map((dish) => ({
      text: dish.name,
      days: blogMapDays(dish.days),
      tone: String((Math.min(...dish.days) - 1) % 5),
    }));
  if (hidden > 0)
    labels.push({ text: `+${hidden} món khác`, days: null, tone: "more" });

  const callouts = blogMapCallouts(labels.map((label) => label.text));
  const lines = document.createElementNS(svgNs, "svg");
  lines.setAttribute("class", "blog-map-spot-lines");
  lines.setAttribute("aria-hidden", "true");
  labels.forEach((label, index) => {
    const { elbow, end, side } = callouts[index];
    const line = document.createElementNS(svgNs, "polyline");
    line.setAttribute("points", `0,0 ${elbow.x},${elbow.y} ${end.x},${end.y}`);
    // A length of 1 lets the stylesheet draw the line from the dot outward.
    line.setAttribute("pathLength", "1");
    line.setAttribute("data-tone", label.tone);
    line.style.setProperty("--order", String(index));
    lines.append(line);

    // The label hangs off the flat end of its line, on its side of the spot.
    const tag = document.createElement("span");
    tag.className = "blog-map-spot-label";
    tag.dataset.side = side;
    tag.dataset.tone = label.tone;
    // The marker has no width, so `right: -x` puts a left label's right edge at x.
    if (side === "right") tag.style.left = `${end.x}px`;
    else tag.style.right = `${-end.x}px`;
    tag.style.top = `${end.y}px`;
    tag.style.setProperty("--order", String(index));
    if (label.days) {
      const days = document.createElement("span");
      days.className = "blog-map-spot-day";
      days.textContent = label.days;
      tag.append(days);
    }
    const name = document.createElement("span");
    name.className = "blog-map-spot-name";
    name.textContent = label.text;
    tag.append(name);
    pin.append(tag);
  });
  const dot = document.createElement("span");
  dot.className = "blog-map-spot-dot";
  // Closed, the dot says how many dishes wait behind it.
  const count = document.createElement("span");
  count.className = "blog-map-spot-count";
  count.textContent = String(place.dishes.length);
  dot.append(count);
  pin.prepend(lines, dot);

  const dishes = place.dishes
    .map((dish) => `${dish.name} (${blogMapDays(dish.days)})`)
    .join(", ");
  const where = place.restaurantNames.join(", ");
  pin.title = `${where}: ${dishes}`;
  pin.setAttribute("aria-label", `${where}: ${dishes}`);
  return pin;
}

/** Shown when nothing is located yet: the whole country, like the owner location picker. */
const vietnamView = { center: [106.2, 16.3] as [number, number], zoom: 4.6 };

/**
 * The half-page map of a blog: the places of the shared roadmap, pinned on the base map.
 * It never searches places or asks for a route; the pins come from the blog's own data.
 */
export function BlogMap({ stops }: { stops: BlogMapStop[] }) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapboxMap | null>(null);
  const fit = useRef<() => void>(() => {});
  const draw = useRef<() => void>(() => {});
  const markers = useRef<
    { marker: Marker; element: HTMLElement; dishes: number }[]
  >([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Dishes at the same spot share one pin, so their names never cover each other.
  const places = useMemo(() => groupBlogMapStops(stops), [stops]);
  const points = useMemo(
    () =>
      places.map(
        (place) => [place.longitude, place.latitude] as [number, number],
      ),
    [places],
  );
  // The pins arrive once the restaurants of the roadmap have been read, so the
  // latest list is kept in a ref and drawn when it changes.
  const latest = useRef({ places, points });
  useEffect(() => {
    latest.current = { places, points };
  }, [places, points]);

  useEffect(() => {
    if (!token || !container.current) return;
    const element = container.current;
    let disposed = false;
    let instance: MapboxMap | null = null;
    let observer: ResizeObserver | null = null;
    const reducedMotion = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fail = (event?: unknown) => {
      if (disposed) return;
      const code = (event as { error?: { status?: unknown } } | undefined)
        ?.error?.status;
      setErrorStatus(typeof code === "number" ? code : null);
      setStatus("error");
      observer?.disconnect();
      instance?.remove();
      instance = null;
      map.current = null;
    };

    async function initialize() {
      try {
        const { default: mapboxgl } = await import("mapbox-gl");
        if (disposed) return;
        const first = latest.current.points[0];
        instance = new mapboxgl.Map({
          container: element,
          accessToken: token,
          style: mapStyles.streets,
          center: first ?? vietnamView.center,
          zoom: latest.current.points.length ? 12 : vietnamView.zoom,
          minZoom: 2,
          maxZoom: 18,
          projection: "mercator",
          attributionControl: true,
          cooperativeGestures: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
        map.current = instance;
        instance.touchZoomRotate.disableRotation();
        instance.keyboard.disableRotation();

        fit.current = () => {
          if (!instance || disposed) return;
          if (element.clientWidth === 0 || element.clientHeight === 0) return;
          instance.resize();
          const current = latest.current.points;
          if (!current.length) return;
          if (current.length === 1)
            instance.easeTo({
              center: current[0],
              zoom: 14,
              duration: reducedMotion() ? 0 : 360,
            });
          else {
            const bounds = new mapboxgl.LngLatBounds(current[0], current[0]);
            for (const point of current.slice(1)) bounds.extend(point);
            instance.fitBounds(bounds, {
              padding: { top: 72, right: 64, left: 48, bottom: 64 },
              maxZoom: 15,
              retainPadding: false,
              duration: reducedMotion() ? 0 : 360,
            });
          }
        };

        /** Opens the spots that have room for their labels at this zoom, closes the rest. */
        const layout = () => {
          if (!instance || disposed) return;
          const spots = markers.current.map(({ marker, dishes }) => {
            const point = instance!.project(marker.getLngLat());
            return { x: point.x, y: point.y, dishes };
          });
          const previous = markers.current.map(
            ({ element }) => element.dataset.state === "open",
          );
          blogMapOpenSpots(spots, previous).forEach((open, index) => {
            markers.current[index].element.dataset.state = open
              ? "open"
              : "closed";
          });
        };
        // Zoom and pan fire every frame; the layout runs at most once per frame.
        let frame = 0;
        const scheduleLayout = () => {
          if (frame) return;
          frame = requestAnimationFrame(() => {
            frame = 0;
            layout();
          });
        };

        /** Draws the pins of the current stops, replacing the previous ones. */
        draw.current = () => {
          if (!instance || disposed) return;
          for (const { marker } of markers.current) marker.remove();
          markers.current = [];
          for (const place of latest.current.places) {
            const element = placePin(place);
            const lngLat: [number, number] = [place.longitude, place.latitude];
            // A closed spot zooms in on itself, so its labels gain room to open.
            element.addEventListener("click", () => {
              if (!instance || element.dataset.state === "open") return;
              instance.easeTo({
                center: lngLat,
                zoom: Math.min(instance.getZoom() + 2, 17),
                duration: reducedMotion() ? 0 : 520,
              });
            });
            const marker = new mapboxgl.Marker({ element, anchor: "center" })
              .setLngLat(lngLat)
              .addTo(instance);
            markers.current.push({
              marker,
              element,
              dishes: place.dishes.length,
            });
          }
          fit.current();
          scheduleLayout();
        };

        instance.on("load", () => {
          if (!instance || disposed) return;
          draw.current();
          setStatus("ready");
        });
        instance.on("zoom", scheduleLayout);
        instance.on("moveend", scheduleLayout);
        instance.on("error", fail);
        observer = new ResizeObserver(() => {
          instance?.resize();
          fit.current();
        });
        observer.observe(element);
      } catch {
        fail();
      }
    }
    void initialize();
    return () => {
      disposed = true;
      observer?.disconnect();
      for (const { marker } of markers.current) marker.remove();
      markers.current = [];
      instance?.remove();
      map.current = null;
      fit.current = () => {};
      draw.current = () => {};
    };
  }, [token, attempt]);

  // The pins follow the stops, once the map itself is ready.
  useEffect(() => {
    if (status !== "ready") return;
    draw.current();
  }, [places, status]);

  const hasMap = Boolean(token);
  const message = !hasMap
    ? "Bản đồ chưa sẵn sàng. Bạn vẫn có thể xem các địa điểm của lộ trình."
    : status === "error"
      ? errorStatus === 401 || errorStatus === 403
        ? `Dịch vụ bản đồ từ chối khóa truy cập (lỗi ${errorStatus}). Bạn vẫn có thể xem các địa điểm của lộ trình.${
            process.env.NODE_ENV === "production"
              ? ""
              : " Kiểm tra NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN trong tài khoản Mapbox rồi chạy lại ứng dụng."
          }`
        : "Chưa tải được bản đồ. Bạn vẫn có thể xem các địa điểm của lộ trình."
      : "Đang tải bản đồ…";

  return (
    <div className="blog-map" data-ready={hasMap && status === "ready"}>
      <div
        ref={container}
        className="blog-map-surface"
        role="region"
        aria-label="Bản đồ các địa điểm của lộ trình"
      />
      {!hasMap || status !== "ready" ? (
        <div className="blog-map-status" role="status">
          <p>{message}</p>
          {hasMap && status === "error" && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setStatus("loading");
                setErrorStatus(null);
                setAttempt((value) => value + 1);
              }}
            >
              Thử lại bản đồ
            </button>
          )}
        </div>
      ) : null}
      {status === "ready" && !stops.length && (
        <p className="blog-map-note" role="status">
          Lộ trình chưa có địa điểm để hiển thị trên bản đồ.
        </p>
      )}
    </div>
  );
}
