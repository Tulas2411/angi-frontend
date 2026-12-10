"use client";
import { useEffect } from "react";

/**
 * Lets the parts of each homepage section rise into place once, as the section enters the
 * screen. Content is hidden only after this script has run (`.hp-reveal-on` on the page),
 * so the page reads in full without it, and reduced motion skips the travel entirely.
 */
export function HomeReveal() {
  useEffect(() => {
    const page = document.querySelector(".hp");
    if (!page) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const parts = Array.from(
      page.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    // Parts of the same section follow each other by 80ms.
    const order = new Map<Element | null, number>();
    for (const part of parts) {
      const section = part.closest("section, article");
      const index = order.get(section) ?? 0;
      order.set(section, index + 1);
      part.style.setProperty("--hp-delay", `${index * 80}ms`);
    }
    page.classList.add("hp-reveal-on");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.shown = "true";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const part of parts) observer.observe(part);
    return () => observer.disconnect();
  }, []);
  return null;
}
