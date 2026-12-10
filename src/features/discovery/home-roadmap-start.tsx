import Image from "next/image";
import type { RoleCode } from "@/features/auth/types";
import { HomeQuickStart } from "./home-quick-start";
import "./home-roadmap-start.css";

/** Stops on the background route, in % of its box: the path's joints (x / 1440, y / 400). */
const routeStops: readonly (readonly [number, number])[] = [
  [15.28, 62.5],
  [29.17, 80],
  [44.44, 52.5],
  [59.72, 70],
  [75, 42.5],
  [88.89, 57.5],
];

/** Main homepage entry: a real RM-01 plan, distinct from the editorial roadmap example below. */
export function HomeRoadmapStart({ role }: { role: RoleCode | null }) {
  return (
    <section
      id="tao-lo-trinh"
      className="home-roadmap-start"
      aria-labelledby="home-planner-title"
    >
      {/* A faint dotted map route with its stops, running the full width of the screen
          behind the words and the photo. */}
      <div className="home-route" aria-hidden>
        <svg
          className="home-route-line"
          viewBox="0 0 1440 400"
          preserveAspectRatio="none"
        >
          <path d="M0 300 C110 300 140 250 220 250 S330 320 420 320 S560 210 640 210 S780 280 860 280 S1000 170 1080 170 S1200 230 1280 230 S1390 150 1440 150" />
        </svg>
        {routeStops.map(([x, y]) => (
          <svg
            key={x}
            className="home-route-pin"
            viewBox="0 0 24 32"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <path d="M12 0C5.4 0 0 5.2 0 11.6 0 20.3 12 32 12 32s12-11.7 12-20.4C24 5.2 18.6 0 12 0Z" />
            <circle cx="12" cy="11.5" r="4.5" />
          </svg>
        ))}
      </div>
      <div className="home-quick-intro">
        <div className="home-quick-copy">
          <p className="home-eyebrow">
            <span className="home-dot" /> Chuyến đi của bạn · Hương vị của bạn
          </p>
          <h1 id="home-planner-title">
            Chuyến đi ngon,
            <br />
            <span>bắt đầu từ đây.</span>
          </h1>
          <p>
            Một điểm đến. Vài ngày thảnh thơi.
            <br />
            Lên lịch cho những bữa ăn đáng nhớ cùng ANGI.
          </p>
        </div>
        <div className="home-quick-photo">
          <Image
            src="/assets/figma/roll-0.png"
            alt="Phở bò với rau thơm, chanh và ớt cho hành trình khám phá món Việt"
            fill
            sizes="(max-width: 700px) 100vw, 48vw"
            preload
          />
          <span>Đi theo gu. Ăn theo cách của bạn.</span>
        </div>
      </div>
      <HomeQuickStart role={role} />
    </section>
  );
}
