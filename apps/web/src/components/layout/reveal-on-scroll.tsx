"use client";

import { useEffect } from "react";

const STAGGER_MS = 70;

/**
 * Fades up every element marked with `data-reveal` once it scrolls into
 * view. Elements already on screen when they mount stay put, so the first
 * paint never flashes. Content that arrives later (after a fetch) is picked
 * up by a MutationObserver, which also covers route changes. Does nothing with prefers-reduced-motion.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.getElementById("conteudo") ?? document.body;

    const io = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort(
            (a, b) =>
              a.getBoundingClientRect().top - b.getBoundingClientRect().top,
          );
        entering.forEach((el, index) => {
          el.style.setProperty("--reveal-delay", `${index * STAGGER_MS}ms`);
          el.dataset.reveal = "shown";
          io.unobserve(el);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    const prepare = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>('[data-reveal=""]').forEach((el) => {
        const { top } = el.getBoundingClientRect();
        if (top < window.innerHeight * 0.92) {
          el.dataset.reveal = "static";
          return;
        }
        el.dataset.reveal = "pending";
        io.observe(el);
      });
    };

    prepare(root);
    const mo = new MutationObserver(() => prepare(root));
    mo.observe(root, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      // Hand unseen elements back so a remount (StrictMode, layout switch)
      // observes them again instead of leaving them hidden.
      root
        .querySelectorAll<HTMLElement>('[data-reveal="pending"]')
        .forEach((el) => {
          el.dataset.reveal = "";
        });
    };
  }, []);

  return null;
}
