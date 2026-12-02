"use strict";

(() => {
  const skills = document.querySelectorAll(".skills-list li");

  function position(trigger, preview) {
    const bounds = trigger.getBoundingClientRect();
    const viewportHeight = document.documentElement.clientHeight;
    const flip = viewportHeight - bounds.bottom < 120 && bounds.top > viewportHeight - bounds.bottom;
    preview.style.setProperty("--skill-left", `${bounds.left}px`);
    preview.style.setProperty("--skill-slide", flip ? "8px" : "-8px");
    preview.style.top = flip ? "auto" : `${bounds.bottom + 5}px`;
    preview.style.bottom = flip ? `${viewportHeight - bounds.top + 5}px` : "auto";
  }

  for (const skill of skills) {
    const trigger = skill.querySelector(".skill-trigger");
    const preview = skill.querySelector(".skill-preview");
    if (typeof preview.showPopover !== "function") continue;

    let hoverOpened = false;
    let closeTimer;

    preview.addEventListener("beforetoggle", (event) => {
      if (event.newState === "open") {
        position(trigger, preview);
      } else {
        clearTimeout(closeTimer);
        hoverOpened = false;
      }
    });

    trigger.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      clearTimeout(closeTimer);
      if (preview.matches(":popover-open")) return;
      hoverOpened = true;
      preview.showPopover();
    });

    preview.addEventListener("pointerenter", () => clearTimeout(closeTimer));

    skill.addEventListener("pointerleave", () => {
      if (!hoverOpened) return;
      closeTimer = setTimeout(() => preview.hidePopover(), 150);
    });
  }

  function followTrigger() {
    const preview = document.querySelector(".skill-preview:popover-open");
    if (!preview) return;
    const trigger = preview.previousElementSibling;
    const { top, bottom } = trigger.getBoundingClientRect();
    if (bottom <= 0 || top >= document.documentElement.clientHeight) preview.hidePopover();
    else position(trigger, preview);
  }

  window.addEventListener("scroll", followTrigger, { passive: true });
  window.addEventListener("resize", followTrigger);
})();
