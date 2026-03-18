/**
 * effect.cv_viewport
 * Scales the CV canvas to fit the viewport and handles PDF/PPTX export.
 */
"use strict";

import { log, SEVERITY } from "./effect.error.js";
import { API_BASE, CV_WIDTH, CV_HEIGHT } from "./config.js";
import PptxGenJS from "pptxgenjs";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

// --- Security helpers ---

/** Safe base64 encode for UTF-8 strings (replaces deprecated unescape/encodeURIComponent) */
function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/** Sanitize filename: only alphanumeric, hyphen, underscore */
function sanitizeFilename(name) {
  if (typeof name !== "string") return "cv-output";
  return name.replace(/[^a-zA-Z0-9_-]/g, "") || "cv-output";
}

/** Validate variant_id for API use (alphanumeric, hyphen, underscore) */
function isValidVariantId(id) {
  return (
    typeof id === "string" && /^[a-zA-Z0-9_-]+$/.test(id) && id.length <= 64
  );
}

/** Ensure URL is same-origin or relative before fetch */
function isSafeSvgUrl(url) {
  try {
    const u = new URL(url, window.location.origin);
    return u.origin === window.location.origin || u.protocol === "data:";
  } catch {
    return false;
  }
}

// --- DOM & scaling ---

function scaleCanvas() {
  const canvas = document.getElementById("cv-canvas");
  const wrapper = document.getElementById("viewport-wrapper");
  if (!canvas || !wrapper) return;

  const wrapperRect = wrapper.getBoundingClientRect();
  const scaleX = wrapperRect.width / CV_WIDTH;
  const scaleY = wrapperRect.height / CV_HEIGHT;
  const scale = Math.min(scaleX, scaleY) * 0.95;

  canvas.style.transform = `scale(${scale})`;
}

function debounce(fn, ms) {
  let timeoutId;
  return function (...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn.apply(this, args), ms);
  };
}

// --- Shared export logic ---

/**
 * Convert SVG img sources to data URLs for html2canvas compatibility.
 * @returns {Array<{img: HTMLImageElement, src: string}|null>} Restore entries for finally block
 */
async function convertSvgImagesToDataUrls(container) {
  const svgImages = container.querySelectorAll('img[src$=".svg"]');
  const originals = [];

  for (const img of svgImages) {
    const src = img.getAttribute("src") || img.src;
    if (!isSafeSvgUrl(src)) {
      originals.push(null);
      continue;
    }
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const svgText = await res.text();
      const encoded = toBase64Utf8(svgText);
      originals.push({ img, src });
      img.src = `data:image/svg+xml;base64,${encoded}`;
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
      });
    } catch (err) {
      log(
        "effect.cv_viewport",
        "SVG to data-URL conversion failed",
        err,
        SEVERITY.WARN
      );
      originals.push(null);
    }
  }

  return originals;
}

function restoreSvgImages(originals) {
  for (const entry of originals) {
    if (entry) entry.img.src = entry.src;
  }
}

/**
 * Shared setup for PDF/PPTX export: hide toolbar, reset transform, convert SVGs.
 * @returns {{ el: HTMLElement, originals: Array, btn: HTMLButtonElement }}
 */
async function prepareExport(btnId) {
  const el = document.getElementById("cv-canvas");
  const toolbar = document.getElementById("toolbar");
  const btn = document.getElementById(btnId);

  if (!el || !toolbar || !btn) throw new Error("Export elements not found");

  btn.disabled = true;
  btn.textContent = "Exporting...";
  toolbar.style.display = "none";
  el.style.transform = "none";

  await new Promise((r) => setTimeout(r, 500));

  const originals = await convertSvgImagesToDataUrls(el);
  await new Promise((r) => setTimeout(r, 200));

  return { el, originals, toolbar, btn };
}

function finishExport(originals, toolbar, btn, btnLabel, scaleCanvasFn) {
  restoreSvgImages(originals);
  if (toolbar) toolbar.style.display = "flex";
  if (btn) {
    btn.disabled = false;
    btn.textContent = btnLabel;
  }
  scaleCanvasFn();
}

// --- PDF export ---

async function exportPdf() {
  const pdfWindow = window.open("", "_blank", "noopener");
  if (pdfWindow) {
    pdfWindow.document.write(
      '<html><head><link rel="stylesheet" href="/styles/pdf-popup.css" /></head>' +
        '<body class="pdf-popup-body"><p>Generating PDF...</p></body></html>'
    );
  }

  let ctx;
  try {
    ctx = await prepareExport("btn-export-pdf");
  } catch (err) {
    log("effect.cv_viewport", "Export preparation failed", err);
    finishExport(
      [],
      document.getElementById("toolbar"),
      document.getElementById("btn-export-pdf"),
      "Export PDF",
      scaleCanvas
    );
    return;
  }

  const { el, originals, toolbar, btn } = ctx;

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
      a.download = `${sanitizeFilename(window.__cvSlug)}-cv.pdf`;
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
    finishExport(originals, toolbar, btn, "Export PDF", scaleCanvas);
  }
}

// --- PPTX export ---

async function exportPptx() {
  let ctx;
  try {
    ctx = await prepareExport("btn-export-pptx");
  } catch (err) {
    log("effect.cv_viewport", "Export preparation failed", err);
    finishExport(
      [],
      document.getElementById("toolbar"),
      document.getElementById("btn-export-pptx"),
      "Export PPTX",
      scaleCanvas
    );
    return;
  }

  const { el, originals, toolbar, btn } = ctx;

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
    const base64Data = imgData.replace(/^data:image\/\w+;base64,/, "");

    const pptx = new PptxGenJS();
    const slide = pptx.addSlide();
    slide.addImage({
      data: `image/jpeg;base64,${base64Data}`,
      x: 0,
      y: 0,
      w: 10,
      h: 5.625,
    });

    const fileName = `${sanitizeFilename(window.__cvSlug)}-cv.pptx`;
    await pptx.writeFile({ fileName });
  } catch (err) {
    log("effect.cv_viewport", "PPTX export failed", err);
  } finally {
    finishExport(originals, toolbar, btn, "Export PPTX", scaleCanvas);
  }
}

// --- Event binding (DOM-ready safe) ---

function init() {
  scaleCanvas();

  const btnPdf = document.getElementById("btn-export-pdf");
  const btnPptx = document.getElementById("btn-export-pptx");
  const btnBack = document.getElementById("btn-back-edit");
  const btnNew = document.getElementById("btn-new-cv");
  const btnWord = document.getElementById("btn-export-word");

  if (btnPdf) btnPdf.addEventListener("click", exportPdf);
  if (btnPptx) btnPptx.addEventListener("click", exportPptx);
  if (btnBack) btnBack.addEventListener("click", () => history.back());
  if (btnNew)
    btnNew.addEventListener("click", () => {
      window.location.href = "/";
    });

  if (btnWord) {
    btnWord.addEventListener("click", () => {
      const params = new URLSearchParams(window.location.search);
      const variantId = params.get("variant_id");
      if (!isValidVariantId(variantId)) return;
      const url = `${API_BASE}/export/word?variant_id=${encodeURIComponent(variantId)}`;
      window.open(url, "_blank", "noopener");
    });
  }
}

window.addEventListener("resize", debounce(scaleCanvas, 150));
window.addEventListener("DOMContentLoaded", init);
