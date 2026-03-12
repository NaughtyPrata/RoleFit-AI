"""
DOCX 24014 Extractor
Parses GovTech 24014-style DOCX content into structured sections.
"""

import io
import re
import zipfile
from xml.etree import ElementTree as ET


PERSONAL_LABELS = {
    "name of staff": "name_of_staff",
    "name of applicant": "name_of_staff",
    "designation": "designation",
    "role & level": "designation",
    "gender": "gender",
    "citizenship": "citizenship",
    "country of residence": "country_of_residence",
}


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip())


def _is_heading(line: str) -> bool:
    upper = line.upper()
    return bool(
        re.match(r"^(I|II|III|IV|V|VI)\.\s+", upper)
        or "PERSONAL PARTICULARS" in upper
        or "EMPLOYMENT HISTORY" in upper
        or "PROFESSIONAL / TECHNICAL EXPERIENCE" in upper
        or "REFERENCE SITES" in upper
    )


def _load_doc_xml(docx_bytes: bytes):
    with zipfile.ZipFile(io.BytesIO(docx_bytes)) as zf:
        xml_bytes = zf.read("word/document.xml")
    root = ET.fromstring(xml_bytes)
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    return root, ns


def _docx_paragraph_lines(root, ns) -> list[str]:
    """Extract plain paragraph lines in document order."""
    lines: list[str] = []

    for p in root.findall(".//w:p", ns):
        texts = [t.text for t in p.findall(".//w:t", ns) if t.text]
        line = _normalize("".join(texts))
        if line:
            lines.append(line)
    return lines


def _docx_tables(root, ns) -> list[list[list[str]]]:
    """Extract all tables as list[table -> rows -> cells]."""
    tables: list[list[list[str]]] = []
    for tbl in root.findall(".//w:tbl", ns):
        rows: list[list[str]] = []
        for tr in tbl.findall("./w:tr", ns):
            cells: list[str] = []
            for tc in tr.findall("./w:tc", ns):
                texts = [t.text for t in tc.findall(".//w:t", ns) if t.text]
                cells.append(_normalize(" ".join(texts)))
            if any(cells):
                rows.append(cells)
        if rows:
            tables.append(rows)
    return tables


def _find_heading_indices(lines: list[str]) -> dict[str, int]:
    idx: dict[str, int] = {}
    for i, line in enumerate(lines):
        up = line.upper()
        if "I. PERSONAL PARTICULARS" in up or up == "PERSONAL PARTICULARS":
            idx["personal"] = i
        elif "II. PROFILE" in up or up.startswith("PROFILE"):
            idx["profile"] = i
        elif "III. EDUCATION" in up or up.startswith("EDUCATION"):
            idx["education"] = i
        elif "IV. EMPLOYMENT HISTORY" in up or "EMPLOYMENT HISTORY" in up:
            idx["employment"] = i
        elif "V. PROFESSIONAL / TECHNICAL EXPERIENCE" in up or "PROFESSIONAL / TECHNICAL EXPERIENCE" in up:
            idx["technical"] = i
        elif "VI. REFERENCE SITES" in up or up == "REFERENCE SITES":
            idx["reference_sites"] = i
    return idx


def _slice_sections(lines: list[str]) -> dict[str, list[str]]:
    idx = _find_heading_indices(lines)
    ordered = sorted((pos, name) for name, pos in idx.items())
    sections: dict[str, list[str]] = {}

    for n, (start, name) in enumerate(ordered):
        end = ordered[n + 1][0] if n + 1 < len(ordered) else len(lines)
        body = [x for x in lines[start + 1 : end] if _normalize(x)]
        sections[name] = body

    return sections


def _extract_personal(lines: list[str], tables: list[list[list[str]]]) -> dict[str, str]:
    out = {
        "name_of_staff": "",
        "designation": "",
        "gender": "",
        "citizenship": "",
        "country_of_residence": "",
    }

    # Prefer table extraction for reliability.
    for table in tables:
        for row in table:
            if not row:
                continue
            first = row[0].strip() if len(row) > 0 else ""
            second = row[1].strip() if len(row) > 1 else ""

            # Case 1: Key in first cell, value in second cell.
            key_norm = first.rstrip(":").strip().lower()
            if key_norm in PERSONAL_LABELS:
                value = _pick_value_from_row(row, start=1)
                if value:
                    out[PERSONAL_LABELS[key_norm]] = value
                continue

            # Case 2: "Key: Value" in first cell.
            if ":" in first:
                maybe_key, maybe_value = [x.strip() for x in first.split(":", 1)]
                maybe_key_norm = maybe_key.lower()
                if maybe_key_norm in PERSONAL_LABELS and maybe_value:
                    out[PERSONAL_LABELS[maybe_key_norm]] = maybe_value

    # Fallback to line-based extraction for any missing fields.
    i = 0
    while i < len(lines):
        raw = lines[i].strip()
        key_norm = raw.rstrip(":").strip().lower()
        if key_norm in PERSONAL_LABELS:
            key = PERSONAL_LABELS[key_norm]
            if out.get(key):
                i += 1
                continue
            nxt = lines[i + 1].strip() if i + 1 < len(lines) else ""
            if nxt and nxt.rstrip(":").strip().lower() not in PERSONAL_LABELS:
                out[key] = nxt
                i += 2
                continue
            value_inline = raw.split(":", 1)[1].strip() if ":" in raw else ""
            if value_inline:
                out[key] = value_inline
        i += 1

    return out


def _pick_value_from_row(row: list[str], start: int = 1) -> str:
    """Pick first meaningful value cell (skip separators like ':')."""
    for idx in range(start, len(row)):
        value = (row[idx] or "").strip()
        if not value:
            continue
        if value in {":", "-", "--"}:
            continue
        return value
    return ""


def _extract_profile(lines: list[str]) -> dict:
    text = " ".join(
        x
        for x in lines
        if x
        and not _is_heading(x)
        and x.upper() != "PERIOD"
        and "DISCIPLINE / UNIVERSITY / CERTIFICATIONS" not in x.upper()
    ).strip()
    return {
        "narrative": text,
        "key_achievements": [],
        "past_works": [],
        "notable_projects": [],
        "present_work": "",
    }


_PERIOD_RE = re.compile(
    r"^(?:[A-Za-z]{3,9}\s+\d{4}|\d{4})\s*[-–]\s*(?:[A-Za-z]{3,9}\s+\d{4}|\d{4}|Present|Current)$",
    re.IGNORECASE,
)


def _is_period(line: str) -> bool:
    return bool(_PERIOD_RE.match(line.strip()))


def _extract_education(lines: list[str], tables: list[list[list[str]]]) -> list[dict[str, str]]:
    # Prefer table where header includes Period + Discipline/Certifications.
    for table in tables:
        if not table:
            continue
        header = " | ".join(table[0]).upper()
        if "PERIOD" not in header:
            continue
        if "DISCIPLINE" not in header and "CERTIFICATION" not in header:
            continue
        if len(table[0]) < 2:
            continue

        out: list[dict[str, str]] = []
        for row in table[1:]:
            period = row[0].strip() if len(row) > 0 else ""
            middle = row[1].strip() if len(row) > 1 else ""
            right = row[2].strip() if len(row) > 2 else ""
            if not period:
                continue

            discipline = middle
            institution = right
            if not right and " / " in middle:
                parts = [p.strip() for p in middle.split(" / ", 1)]
                discipline = parts[0]
                institution = parts[1] if len(parts) > 1 else ""
            out.append(
                {
                    "period": period,
                    "discipline": discipline,
                    "institution": institution,
                }
            )
        if out:
            return out

    # Fallback to line-based extraction.
    filtered = [
        x
        for x in lines
        if x.upper() not in {"PERIOD"}
        and "DISCIPLINE / UNIVERSITY / CERTIFICATIONS" not in x.upper()
    ]
    out: list[dict[str, str]] = []

    i = 0
    while i < len(filtered):
        period = filtered[i]
        if not _is_period(period):
            i += 1
            continue
        discipline_inst = filtered[i + 1] if i + 1 < len(filtered) else ""
        if " / " in discipline_inst:
            discipline, institution = [p.strip() for p in discipline_inst.split(" / ", 1)]
        else:
            discipline, institution = discipline_inst.strip(), ""
        out.append(
            {
                "period": period.strip(),
                "discipline": discipline,
                "institution": institution,
            }
        )
        i += 2

    return out


def _split_responsibilities(raw: str) -> list[str]:
    text = raw.strip()
    if not text:
        return []
    if "•" in text:
        parts = [p.strip() for p in text.split("•") if p.strip()]
        return _normalize_bullets(parts)
    if "\n" in text:
        parts = [p.strip(" -\t") for p in text.splitlines() if p.strip(" -\t")]
        return _normalize_bullets(parts)
    return _normalize_bullets([text.lstrip("- ").strip()])


def _normalize_bullets(items: list[str]) -> list[str]:
    bullets: list[str] = []
    for item in items:
        cleaned = _normalize(item).lstrip("•").strip()
        if not cleaned:
            continue
        # Break paragraph-style responsibilities into sentence-level bullets.
        sentence_count = len(re.findall(r"[.!?](?:\s|$)", cleaned))
        if sentence_count >= 2:
            sentences = re.split(r"(?<=[.!?])\s+", cleaned)
            sentences = [s.strip() for s in sentences if s.strip()]
            if len(sentences) > 1:
                bullets.extend(sentences)
                continue
        bullets.append(cleaned)
    return bullets


def _extract_employment(lines: list[str], tables: list[list[list[str]]]) -> list[dict]:
    # Prefer table where header includes Period + Appointment + Responsibilities.
    for table in tables:
        if not table:
            continue
        header = " | ".join(table[0]).upper()
        if "PERIOD" not in header:
            continue
        if "APPOINTMENT" not in header and "ORGANISATIONS" not in header:
            continue
        if "RESPONSIBILITIES" not in header:
            continue

        out: list[dict] = []
        for row in table[1:]:
            period = row[0].strip() if len(row) > 0 else ""
            appointment = row[1].strip() if len(row) > 1 else ""
            resp_raw = row[2].strip() if len(row) > 2 else ""
            if not period and not appointment and not resp_raw:
                continue
            out.append(
                {
                    "period": period,
                    "appointment": appointment,
                    "responsibilities": _split_responsibilities(resp_raw),
                }
            )
        if out:
            return out

    # Fallback to line-based extraction.
    filtered = [
        x
        for x in lines
        if x.upper() not in {"PERIOD", "APPOINTMENT / ORGANISATIONS", "RESPONSIBILITIES"}
    ]
    out: list[dict] = []
    i = 0

    while i < len(filtered):
        period = filtered[i].strip()
        if not _is_period(period):
            i += 1
            continue

        appointment = filtered[i + 1].strip() if i + 1 < len(filtered) else ""
        responsibilities_raw = filtered[i + 2].strip() if i + 2 < len(filtered) else ""
        out.append(
            {
                "period": period,
                "appointment": appointment,
                "responsibilities": _split_responsibilities(responsibilities_raw),
            }
        )
        i += 3

    return out


def _extract_technical(lines: list[str], tables: list[list[list[str]]]) -> list[dict]:
    # Prefer table where a header row includes "Areas of experience" + "Number of year".
    collected: list[tuple[str, str]] = []

    for table in tables:
        if not table:
            continue

        header_idx = -1
        area_col = -1
        years_col = -1

        for idx, row in enumerate(table):
            if len(row) < 2:
                continue
            header_cells = [c.upper() for c in row]
            has_area = any("AREAS OF EXPERIENCE" in c for c in header_cells)
            has_years = any("NUMBER OF YEAR" in c or "YEAR(S)" in c for c in header_cells)
            if has_area and has_years:
                header_idx = idx
                for c_idx, c in enumerate(header_cells):
                    if area_col < 0 and "AREAS OF EXPERIENCE" in c:
                        area_col = c_idx
                    if years_col < 0 and ("NUMBER OF YEAR" in c or "YEAR(S)" in c):
                        years_col = c_idx
                break

        if header_idx < 0:
            continue

        table_items: list[tuple[str, str]] = []
        for row in table[header_idx + 1 :]:
            if not any(row):
                continue
            if len(row) < 2:
                continue
            area = row[area_col].strip() if 0 <= area_col < len(row) else ""
            years = row[years_col].strip() if 0 <= years_col < len(row) else ""

            # Fallback for inconsistent tables where columns are shifted/merged.
            if not area and len(row) >= 2:
                area = row[1].strip()
            if not years and len(row) >= 3:
                years = row[2].strip()

            # Skip rows that are clearly not data rows.
            if not area or area.upper() in {"AREAS OF EXPERIENCE", "S/N"}:
                continue
            if _is_heading(area):
                break

            years_clean = ""
            m = re.search(r"(\d+(?:\.\d+)?)", years)
            if m:
                years_clean = m.group(1)
            else:
                # Sometimes years are embedded in area text.
                m2 = re.search(r"(.+?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*(?:YEARS?)?$", area, re.IGNORECASE)
                if m2:
                    area = m2.group(1).strip()
                    years_clean = m2.group(2)

            table_items.append((area, years_clean))

        if table_items:
            collected.extend(table_items)

    if collected:
        bullets = _dedupe_technical_bullets(collected)
        if bullets:
            return [{"header": "Areas of experience", "bullets": bullets}]

    # Fallback to line-based extraction.
    filtered = []
    for x in lines:
        up = x.upper()
        if up in {"S/N", "AREAS OF EXPERIENCE", "NUMBER OF YEAR(S)"}:
            continue
        if "PRE-REQUISITE SKILL SETS" in up:
            continue
        filtered.append(x)

    fallback_items: list[tuple[str, str]] = []
    i = 0
    while i < len(filtered):
        token = filtered[i].strip()
        if re.match(r"^\d+$", token):
            area = filtered[i + 1].strip() if i + 1 < len(filtered) else ""
            years = filtered[i + 2].strip() if i + 2 < len(filtered) else ""
            if area:
                ym = re.search(r"(\d+(?:\.\d+)?)", years)
                fallback_items.append((area, ym.group(1) if ym else ""))
            i += 3
            continue
        i += 1

    # Additional fallback for condensed single-line table text:
    # "1 Cloud Infrastructure and AWS 3.0 2 Technical Architecture ... 3.0 ..."
    condensed = " ".join(filtered)
    for m in re.finditer(r"\b\d+\s+(.+?)\s+(\d+(?:\.\d+)?)\b", condensed):
        area = _normalize(m.group(1))
        if area and area.upper() not in {"S/N", "AREAS OF EXPERIENCE"}:
            fallback_items.append((area, m.group(2)))

    # Fallback for paragraph-style lines:
    # "Front-end Development (4+ years) – ... "
    for line in filtered:
        line_n = _normalize(line)
        if not line_n:
            continue
        m = re.match(
            r"^(.+?)\s*\(\s*(\d+(?:\.\d+)?)\+?\s*years?\s*\)\s*[–-]\s*.+$",
            line_n,
            flags=re.IGNORECASE,
        )
        if m:
            fallback_items.append((m.group(1).strip(), m.group(2).strip()))
            continue
        # Also allow lines like "Skill - 4 years"
        m2 = re.match(
            r"^(.+?)\s*[–-]\s*(\d+(?:\.\d+)?)\+?\s*years?.*$",
            line_n,
            flags=re.IGNORECASE,
        )
        if m2:
            fallback_items.append((m2.group(1).strip(), m2.group(2).strip()))

    bullets = _dedupe_technical_bullets(fallback_items)
    return [{"header": "Areas of experience", "bullets": bullets}] if bullets else []


def _dedupe_technical_bullets(items: list[tuple[str, str]]) -> list[str]:
    """De-duplicate by normalized area; keep highest years if duplicates appear."""
    by_area: dict[str, tuple[str, str]] = {}
    for area_raw, years_raw in items:
        area = _normalize(area_raw)
        if not area:
            continue
        key = re.sub(r"\s+", " ", area).strip().lower()
        years = years_raw.strip()

        if key not in by_area:
            by_area[key] = (area, years)
            continue

        prev_area, prev_years = by_area[key]
        # Keep whichever has better year information.
        prev_num = float(prev_years) if re.match(r"^\d+(?:\.\d+)?$", prev_years) else -1
        curr_num = float(years) if re.match(r"^\d+(?:\.\d+)?$", years) else -1
        if curr_num > prev_num:
            by_area[key] = (area, years)
        elif prev_num < 0 and curr_num < 0 and len(area) > len(prev_area):
            by_area[key] = (area, years)

    bullets: list[str] = []
    for area, years in by_area.values():
        years_text = f"{years} years" if years else ""
        bullets.append(f"{area} - {years_text}".strip(" -"))
    return bullets


def _extract_reference_sites(lines: list[str], tables: list[list[list[str]]]) -> dict:
    email = ""
    phone = ""
    for line in lines:
        email_match = re.search(r"email\s*:\s*(.+)$", line, re.IGNORECASE)
        if email_match and not email:
            email = email_match.group(1).strip()
        phone_match = re.search(r"phone\s*:\s*(.+)$", line, re.IGNORECASE)
        if phone_match and not phone:
            phone = phone_match.group(1).strip()

    # Prefer reference-site table if present.
    for table in tables:
        if not table:
            continue
        header_blob = " | ".join(" | ".join(r).upper() for r in table[:2])
        if "NAME OF COMPANY" not in header_blob:
            continue
        if "TOTAL VALUE" not in header_blob and "DETAILS OF PAST / CURRENT CONTRACTS" not in header_blob:
            continue

        sites: list[dict] = []
        for row in table[1:]:
            sn = row[0].strip() if len(row) > 0 else ""
            if not sn:
                continue
            if not re.match(r"^\d+$", sn):
                continue
            sites.append(
                {
                    "sn": sn,
                    "name_of_company": row[1].strip() if len(row) > 1 else "",
                    "contract_details": row[2].strip() if len(row) > 2 else "",
                    "total_value_of_contract": row[3].strip() if len(row) > 3 else "",
                    "percentage_of_work_completed": row[4].strip() if len(row) > 4 else "",
                    "date_of_completion": row[5].strip() if len(row) > 5 else "",
                }
            )
        if sites:
            return {"email": email, "phone": phone, "sites": sites}

    # Fallback to line-based extraction.
    filtered = [x for x in lines if x.strip()]
    filtered = [
        x
        for x in filtered
        if x.upper()
        not in {
            "S/N",
            "NAME OF COMPANY",
            "(I.E. CUSTOMER)",
            "DETAILS OF PAST / CURRENT CONTRACTS EXECUTED BY THE SUPPLIER",
            "(I.E. TITLE OF PROJECT, PROJECT DESCRIPTION, ETC.)",
            "TOTAL VALUE OF CONTRACT",
            "PERCENT-AGE OF WORK COMPLET-ED",
            "DATE OF COMPLET-ION",
        }
    ]

    sites: list[dict] = []
    i = 0
    while i + 5 < len(filtered):
        if not re.match(r"^\d+$", filtered[i].strip()):
            i += 1
            continue
        sites.append(
            {
                "sn": filtered[i].strip(),
                "name_of_company": filtered[i + 1].strip(),
                "contract_details": filtered[i + 2].strip(),
                "total_value_of_contract": filtered[i + 3].strip(),
                "percentage_of_work_completed": filtered[i + 4].strip(),
                "date_of_completion": filtered[i + 5].strip(),
            }
        )
        i += 6

    return {"email": email, "phone": phone, "sites": sites}


def extract_docx_24014_from_bytes(docx_bytes: bytes) -> dict:
    """
    Parse a 24014-style DOCX and return normalized 24014 JSON payload.
    """
    root, ns = _load_doc_xml(docx_bytes)
    lines = _docx_paragraph_lines(root, ns)
    tables = _docx_tables(root, ns)
    sections = _slice_sections(lines)

    personal = _extract_personal(sections.get("personal", []), tables)
    profile = _extract_profile(sections.get("profile", []))
    education = _extract_education(sections.get("education", []), tables)
    employment = _extract_employment(sections.get("employment", []), tables)
    technical_experience = _extract_technical(sections.get("technical", []), tables)
    reference = _extract_reference_sites(sections.get("reference_sites", []), tables)

    return {
        "format": "24014",
        "personal_particulars": personal,
        "profile": profile,
        "education": education,
        "employment": employment,
        "technical_experience": technical_experience,
        "reference": reference,
    }
