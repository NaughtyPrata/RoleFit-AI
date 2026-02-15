#!/usr/bin/env python3
"""
LEGACY: PPTX to Images Converter
Converts PPTX → PDF → JPG via LibreOffice + poppler.

NOT CURRENTLY USED. The pipeline uses effect_extract_pptx_text.py for direct
text extraction instead. Kept for future use when image-based AI transcription
is needed (complex layouts, tables, image-heavy slides).

Requirements:
- LibreOffice installed (brew install libreoffice)
- Poppler installed (brew install poppler)
- Python packages: pdf2image, Pillow

Usage:
    python scripts/effect_convert_pptx_to_images.py <pptx_file_path> <output_dir>

To restore: See orchestrator/pptx_converter.js and pipeline.js LEGACY comments.
"""

import sys
import subprocess
from pathlib import Path
from typing import TypedDict

from pdf2image import convert_from_path
import tempfile
from config import CONFIG
from effect_error import error, info


class ConversionResult(TypedDict, total=False):
    success: bool
    error: str
    job_id: str
    slide_count: int
    image_paths: list[str]
    output_dir: str


def convert_pptx_to_pdf(pptx_path: str | Path, output_dir: str | Path) -> Path | None:
    """
    Convert PPTX to PDF using LibreOffice headless mode.
    
    Args:
        pptx_path: Path to input PPTX file
        output_dir: Directory to save PDF
        
    Returns:
        Path to generated PDF file or None if failed
    """
    pptx_path = Path(pptx_path)
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    
    print(f"Converting PPTX to PDF: {pptx_path.name}")
    
    try:
        # Run LibreOffice in headless mode
        result = subprocess.run(
            [
                'soffice',
                '--headless',
                '--convert-to', 'pdf',
                '--outdir', str(output_dir),
                str(pptx_path)
            ],
            capture_output=True,
            text=True,
            timeout=CONFIG.SOFFICE_TIMEOUT
        )
        
        if result.returncode != 0:
            print(f"Error converting PPTX to PDF: {result.stderr}")
            return None
            
        # Construct expected PDF path
        pdf_path = output_dir / f"{pptx_path.stem}.pdf"
        
        if not pdf_path.exists():
            print(f"PDF file not created: {pdf_path}")
            return None
            
        print(f"  ✓ PDF created: {pdf_path.name}")
        return pdf_path
        
    except subprocess.TimeoutExpired:
        error("effect_convert_pptx_to_images", "convert_pptx_to_pdf", f"LibreOffice conversion timed out ({CONFIG.SOFFICE_TIMEOUT}s)")
        return None
    except FileNotFoundError:
        error("effect_convert_pptx_to_images", "convert_pptx_to_pdf", "LibreOffice not found. Install with: brew install libreoffice")
        return None
    except OSError as e:
        error("effect_convert_pptx_to_images", "convert_pptx_to_pdf", f"PPTX conversion failed: {e}")
        return None


def convert_pdf_to_images(
    pdf_path: str | Path,
    output_dir: str | Path,
    dpi: int = 100,
    quality: int = 70,
    max_width: int = 1024,
) -> list[Path]:
    """
    Convert PDF pages to individual JPEG images.
    
    Args:
        pdf_path: Path to input PDF file
        output_dir: Directory to save images
        dpi: Resolution for image conversion (default 100)
        quality: JPEG quality 1-100 (default 70)
        max_width: Max image width in pixels (default 1024)
        
    Returns:
        List of created image paths
    """
    pdf_path = Path(pdf_path)
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    
    print(f"Converting PDF to images: {pdf_path.name}")
    
    try:
        # Convert PDF to images
        images = convert_from_path(pdf_path, dpi=dpi)
        
        image_paths = []
        
        for i, image in enumerate(images, 1):
            # Create output filename
            output_filename = f"slide_{i:03d}.jpg"
            output_path = output_dir / output_filename
            
            if image.mode != 'RGB':
                image = image.convert('RGB')

            if image.width > max_width:
                ratio = max_width / image.width
                new_height = int(image.height * ratio)
                image = image.resize((max_width, new_height))

            image.save(output_path, "JPEG", quality=quality, optimize=True)
            image_paths.append(output_path)
            print(f"  ✓ Saved: {output_filename}")
            
        print(f"Converted {len(image_paths)} slides")
        return image_paths
        
    except (OSError, RuntimeError) as e:
        error("effect_convert_pptx_to_images", "convert_pdf_to_images", f"PDF to images failed: {e}. Make sure poppler is installed: brew install poppler")
        return []


def convert_pptx_to_images(
    pptx_path: str | Path,
    output_dir: str | Path,
    job_id: str | None = None,
    cleanup_pdf: bool = True,
) -> ConversionResult:
    """
    Full pipeline: PPTX → PDF → Images
    
    Args:
        pptx_path: Path to input PPTX file
        output_dir: Base directory for output
        job_id: Optional job ID (defaults to PPTX filename)
        cleanup_pdf: Whether to delete intermediate PDF (default True)
        
    Returns:
        Dictionary with status and image paths
    """
    pptx_path = Path(pptx_path)
    
    if not pptx_path.exists():
        return {
            'success': False,
            'error': f"PPTX file not found: {pptx_path}"
        }
    
    # Use job_id or filename as identifier
    if job_id is None:
        job_id = pptx_path.stem
    
    # Create temp directory for PDF
    temp_dir = Path(tempfile.gettempdir()) / 'cv_generator_pdf'
    temp_dir.mkdir(parents=True, exist_ok=True)
    
    # Create output directory for images
    images_dir = Path(output_dir) / job_id
    images_dir.mkdir(parents=True, exist_ok=True)
    
    # Step 1: PPTX → PDF
    pdf_path = convert_pptx_to_pdf(pptx_path, temp_dir)
    
    if pdf_path is None:
        return {
            'success': False,
            'error': 'Failed to convert PPTX to PDF'
        }
    
    # Step 2: PDF → Images
    image_paths = convert_pdf_to_images(pdf_path, images_dir)
    
    # Cleanup intermediate PDF if requested
    if cleanup_pdf and pdf_path.exists():
        pdf_path.unlink()
        print(f"  ✓ Cleaned up temporary PDF")
    
    if not image_paths:
        return {
            'success': False,
            'error': 'Failed to convert PDF to images'
        }
    
    return {
        'success': True,
        'job_id': job_id,
        'slide_count': len(image_paths),
        'image_paths': [str(p) for p in image_paths],
        'output_dir': str(images_dir)
    }


def main() -> None:
    if len(sys.argv) < 3:
        print("Usage: python convert_pptx_to_images.py <pptx_file> <output_dir>")
        sys.exit(1)
    
    pptx_file = sys.argv[1]
    output_dir = sys.argv[2]
    
    result = convert_pptx_to_images(pptx_file, output_dir)
    
    if result['success']:
        print(f"\n✅ Success!")
        print(f"Job ID: {result['job_id']}")
        print(f"Slides: {result['slide_count']}")
        print(f"Output: {result['output_dir']}")
    else:
        print(f"\n❌ Error: {result['error']}")
        sys.exit(1)


if __name__ == "__main__":
    main()
