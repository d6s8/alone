"use strict";

(() => {
  const skills = document.querySelectorAll(".skills-list li");

  function position(trigger, preview) {
    const bounds = trigger.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const margin = 12;
    const gap = 12;
    const width = Math.min(Math.max(250, bounds.width + 32), clientWidth - 2 * margin);
    preview.style.width = `${width}px`;

    // The closed popover needs a rendered box so we can measure its content height.
    const measuring = !preview.matches(":popover-open");
    if (measuring) preview.style.display = "block";
    const height = preview.offsetHeight;
    if (measuring) preview.style.removeProperty("display");

    const centeredLeft = bounds.left + (bounds.width - width) / 2;
    const left = Math.max(margin, Math.min(centeredLeft, clientWidth - width - margin));
    const spaceBelow = clientHeight - bounds.bottom;
    const placeBelow = spaceBelow >= height + gap + margin || spaceBelow >= bounds.top;
    const preferredTop = placeBelow ? bounds.bottom + gap : bounds.top - gap - height;
    const top = Math.max(margin, Math.min(preferredTop, clientHeight - height - margin));
    preview.style.left = `${left}px`;
    preview.style.top = `${top}px`;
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
