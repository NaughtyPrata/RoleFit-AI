/**
 * pptx_converter
 * LEGACY: Converts PPTX → PDF → JPG images.
 *
 * This module is NOT currently used. The extraction pipeline uses
 * pptx_text_extractor (extraction microservice) for direct text extraction.
 *
 * DEPRECATED: The Python script was removed. To restore the image-based flow
 * (for complex layouts, tables, image-heavy CVs), add a /convert/pptx-to-images
 * endpoint to extraction-service and call it via HTTP instead.
 */
"use strict";

function convertPptxToImages(_pptxPath, _outputDir, _jobId) {
  return Promise.reject(
    new Error(
      "Legacy PPTX→images flow deprecated. Add /convert/pptx-to-images to extraction-service to restore."
    )
  );
}

export { convertPptxToImages };
