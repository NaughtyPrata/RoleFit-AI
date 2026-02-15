/**
 * effect.cv_viewport
 * Scales the CV canvas to fit the viewport and handles PDF export.
 */
"use strict";

import { log } from "./effect.error.js";
import { CV_WIDTH, CV_HEIGHT } from "./config.js";

function scaleCanvas() {
  const canvas = document.getElementById("cv-canvas");
  const wrapper = document.getElementById("viewport-wrapper");
  const wrapperRect = wrapper.getBoundingClientRect();

  const scaleX = wrapperRect.width / CV_WIDTH;
  const scaleY = wrapperRect.height / CV_HEIGHT;
  const scale = Math.min(scaleX, scaleY) * 0.95;

  canvas.style.transform = `scale(${scale})`;
}

async function exportPdf() {
  const el = document.getElementById("cv-canvas");
  const toolbar = document.getElementById("toolbar");
  const btn = document.getElementById("btn-export-pdf");

  btn.disabled = true;
  btn.textContent = "Exporting...";
  toolbar.style.display = "none";
  el.style.transform = "none";

  await new Promise((r) => setTimeout(r, 500));

  try {
    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      width: CV_WIDTH,
      height: CV_HEIGHT,
      scrollX: 0,
      scrollY: 0,
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.98);
    const { jsPDF } = window.jspdf || {};
    const pdf = new jsPDF({
      unit: "px",
      format: [CV_WIDTH, CV_HEIGHT],
      orientation: "landscape",
      hotfixes: ["px_scaling"],
    });
    pdf.addImage(imgData, "JPEG", 0, 0, CV_WIDTH, CV_HEIGHT);
    pdf.save(`${window.__cvSlug || "cv-output"}-cv.pdf`);
  } catch (err) {
    log("effect.cv_viewport", "PDF export failed", err);
  } finally {
    toolbar.style.display = "flex";
    btn.disabled = false;
    btn.textContent = "Export PDF";
    scaleCanvas();
  }
}

window.addEventListener("resize", scaleCanvas);
window.addEventListener("DOMContentLoaded", scaleCanvas);

document.getElementById("btn-export-pdf").addEventListener("click", exportPdf);
