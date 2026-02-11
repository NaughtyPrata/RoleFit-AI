# CV Layout Constraints

Fixed canvas: 1280 x 720px (16:9 landscape)

## Right Side (AI-generated content)

| Section              | Max chars | Notes                                                    |
|----------------------|-----------|----------------------------------------------------------|
| Header title         | 75        | Single line, describes role fit                          |
| Description          | 350       | 1 paragraph about the candidate                          |
| Competency tags      | max 12    | Max 2 rows of wrapping, no per-tag char limit            |
| Competency narrative | 410       | 1 paragraph connecting tags to JD requirements           |
| Project highlights   | 1170 total| Distributed across 2-4 projects                         |
| Project title        | 60        | Per project                                              |
| Project description  | 293       | Per project at 4 projects                                |

### Project highlights scaling rule
Total budget is ~1,170 characters for the entire section.
- 4 projects: 293 chars each
- 3 projects: ~440 chars each (+50%)
- 2 projects: ~586 chars each (+100%)

Fewer projects = more detail per project.

## Left Side (factual content)

| Section           | Max items | Max chars per item | Priority |
|-------------------|-----------|--------------------|----------|
| Photo             | 1         | -                  | fixed    |
| Name              | 1         | -                  | fixed    |
| Department        | 1         | -                  | fixed    |
| Experience stats  | 2-4       | -                  | 2        |
| Certifications    | 0-4       | 30                 | 1 (highest) |
| Domain experience | 0-3       | -                  | 3 (lowest)  |

### Left side priority cascade
Total ~8 flexible slots available after photo/name/department.

1. **Certifications first** — always fill certs before anything else
2. **Experience stats** — default 2, can expand to 4 if no certs
3. **Domain experience** — fills remaining space after certs
4. If certs overflow (4+), domain gets squeezed or dropped entirely

## General Rules
- All character counts include spaces
- No frontend truncation — agent must write to fit
- Constraints are hardcoded in the cv_rewriter output schema
