"use strict";

const CV_WIDTH = 1280;
const CV_HEIGHT = 720;

function scaleCanvas() {
  const canvas = document.getElementById("cv-canvas");
  const wrapper = document.getElementById("viewport-wrapper");
  const wrapperRect = wrapper.getBoundingClientRect();

  const scaleX = wrapperRect.width / CV_WIDTH;
  const scaleY = wrapperRect.height / CV_HEIGHT;
  const scale = Math.min(scaleX, scaleY) * 0.95;

  canvas.style.transform = `scale(${scale})`;
}

function exportPdf() {
  const canvas = document.getElementById("cv-canvas");
  const toolbar = document.getElementById("toolbar");

  toolbar.style.display = "none";
  canvas.style.transform = "none";

  const opt = {
    margin: 0,
    filename: "samuel-tan-01-cv.pdf",
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      width: CV_WIDTH,
      height: CV_HEIGHT,
    },
    jsPDF: {
      unit: "px",
      format: [CV_WIDTH, CV_HEIGHT],
      orientation: "landscape",
      hotfixes: ["px_scaling"],
    },
  };

  html2pdf()
    .set(opt)
    .from(canvas)
    .save()
    .then(() => {
      toolbar.style.display = "flex";
      scaleCanvas();
    })
    .catch((err) => {
      console.error("PDF export failed:", err);
      toolbar.style.display = "flex";
      scaleCanvas();
    });
}

window.addEventListener("resize", scaleCanvas);
window.addEventListener("DOMContentLoaded", scaleCanvas);

document.getElementById("btn-export-pdf").addEventListener("click", exportPdf);
