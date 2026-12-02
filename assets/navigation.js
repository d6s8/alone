"use strict";

(() => {
  let pendingSection;

  function center(section) {
    const fits = section.getBoundingClientRect().height <= document.documentElement.clientHeight;
    const target = fits ? section : section.querySelector(".section-heading") || section;
    target.scrollIntoView({ block: "center" });
  }

  function cancelCorrection() {
    pendingSection = null;
  }

  // The downloaded project cards can change the height of every section above the scroll target.
  document.addEventListener("projects:ready", () => {
    if (pendingSection && window.location.hash === `#${pendingSection.id}`) center(pendingSection);
    cancelCorrection();
  }, { once: true });
  window.addEventListener("wheel", cancelCorrection, { passive: true });
  window.addEventListener("pointerdown", cancelCorrection, { passive: true });
  window.addEventListener("keydown", cancelCorrection);

  for (const link of document.querySelectorAll(".hero-nav a[href^='#']")) {
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const section = document.getElementById(link.hash.slice(1));
      if (!section) return;

      event.preventDefault();
      if (window.location.hash !== link.hash) window.history.pushState(null, "", link.hash);
      section.focus({ preventScroll: true });
      pendingSection = section;
      center(section);
    });
  }
})();
