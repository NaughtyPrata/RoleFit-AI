/**
 * effect.cv_viewport
 * Scales the CV canvas to fit the viewport and handles PDF export.
 */
"use strict";

import { log, SEVERITY } from "./effect.error.js";
import { API_BASE, CV_WIDTH, CV_HEIGHT } from "./config.js";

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

  const pdfWindow = window.open("", "_blank", "noopener");
  if (pdfWindow) {
    pdfWindow.document.write(
      '<html><head><link rel="stylesheet" href="/styles/pdf-popup.css" /></head>' +
      '<body class="pdf-popup-body"><p>Generating PDF...</p></body></html>'
    );
  }

  btn.disabled = true;
  btn.textContent = "Exporting...";
  toolbar.style.display = "none";
  el.style.transform = "none";

  await new Promise((r) => setTimeout(r, 500));

  const svgImages = el.querySelectorAll('img[src$=".svg"]');
  const originals = [];
  for (const img of svgImages) {
    try {
      const res = await fetch(img.src);
      const svgText = await res.text();
      const encoded = btoa(unescape(encodeURIComponent(svgText)));
      originals.push({ img, src: img.src });
      img.src = `data:image/svg+xml;base64,${encoded}`;
      await new Promise((r) => { img.onload = r; img.onerror = r; });
    } catch (err) {
      log("effect.cv_viewport", "SVG to data-URL conversion failed", err, SEVERITY.WARN);
      originals.push(null);
    }
  }
  await new Promise((r) => setTimeout(r, 200));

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
    const blob = pdf.output("blob");
    const blobUrl = URL.createObjectURL(blob);

    if (pdfWindow) {
      pdfWindow.location.href = blobUrl;
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    } else {
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${window.__cvSlug || "cv-output"}-cv.pdf`;
      a.click();
      URL.revokeObjectURL(blobUrl);
    }
  } catch (err) {
    log("effect.cv_viewport", "PDF export failed", err);
    if (pdfWindow) {
      pdfWindow.document.body.className = "pdf-popup-body";
      pdfWindow.document.body.innerHTML =
        '<p class="pdf-popup-error">PDF export failed. Please try again.</p>';
    }
  } finally {
    for (const entry of originals) {
      if (entry) entry.img.src = entry.src;
    }
    toolbar.style.display = "flex";
    btn.disabled = false;
    btn.textContent = "Export PDF";
    scaleCanvas();
  }
}

window.addEventListener("resize", scaleCanvas);
window.addEventListener("DOMContentLoaded", scaleCanvas);

document.getElementById("btn-export-pdf").addEventListener("click", exportPdf);

document.getElementById("btn-back-edit").addEventListener("click", () => {
  history.back();
});

document.getElementById("btn-new-cv").addEventListener("click", () => {
  window.location.href = "/";
});

document.getElementById("btn-export-word").addEventListener("click", () => {
  const params = new URLSearchParams(window.location.search);
  const variantId = params.get("variant_id");
  if (!variantId) return;
  const url = `${API_BASE}/export/word?variant_id=${encodeURIComponent(variantId)}`;
  window.open(url, "_blank", "noopener");
});
