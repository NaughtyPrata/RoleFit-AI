"use strict";

import "../web-components/landing-nav.js";
import "../web-components/landing-drop-zone.js";
import "../web-components/landing-instructions.js";
import "../web-components/landing-footer.js";

document.addEventListener("DOMContentLoaded", () => {
  const cvDrop = document.getElementById("drop-cv");
  const jdDrop = document.getElementById("drop-jd");
  const btn = document.getElementById("btn-generate");

  function updateButton() {
    btn.disabled = !(cvDrop?.file && jdDrop?.file);
  }

  cvDrop?.addEventListener("file-selected", updateButton);
  jdDrop?.addEventListener("file-selected", updateButton);

  btn?.addEventListener("click", () => {
    const instructions = document.querySelector("landing-instructions")?.value || "";
    console.log("Generate CV", {
      cv: cvDrop?.file?.name,
      jd: jdDrop?.file?.name,
      instructions,
    });
  });
});
