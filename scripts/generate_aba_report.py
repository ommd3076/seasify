import os
import subprocess
from typing import Dict, List, Tuple

import docx
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Inches, Pt, RGBColor
from pypdf import PdfReader

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ASSETS = os.path.join(ROOT, 'report_assets')
SHOTS = os.path.join(ASSETS, 'screenshots')
OUT_DOCX = os.path.join(ROOT, 'Seasify_ABA_Report.docx')
OUT_PDF = os.path.join(ROOT, 'Seasify_ABA_Report.pdf')
SOFFICE = r'C:\Users\ommd3\AppData\Local\LibreOfficePortable\program\soffice.exe'

PROJECT_TITLE = (
    'Seasify: Coastal Water-Level Pattern Recognition and Surge–Ebb '
    'Mass-Balance Verifier using Finite Automata and a 4-State Pushdown Automaton'
)

BLACK = RGBColor(0x00, 0x00, 0x00)
MUTED = RGBColor(0x44, 0x44, 0x44)
NAVY = RGBColor(0x00, 0x20, 0x60)
MAROON = RGBColor(0x80, 0x00, 0x00)


def set_run_tnr(run, size_pt: float, bold: bool = False, italic: bool = False,
                underline: bool = False, color: RGBColor = BLACK) -> None:
    run.font.name = 'Times New Roman'
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    run.underline = underline
    run.font.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts')
        rPr.insert(0, rFonts)
    for attr in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'):
        rFonts.set(qn(attr), 'Times New Roman')


def set_default_styles(doc: Document) -> None:
    normal = doc.styles['Normal']
    normal.font.name = 'Times New Roman'
    normal.font.size = Pt(12)
    normal.font.color.rgb = BLACK
    rPr = normal.element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts')
        rPr.insert(0, rFonts)
    for attr in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'):
        rFonts.set(qn(attr), 'Times New Roman')


def add_page_border(section) -> None:
    sectPr = section._sectPr
    old = sectPr.find(qn('w:pgBorders'))
    if old is not None:
        sectPr.remove(old)
    pgBorders = parse_xml(
        f'<w:pgBorders {nsdecls("w")} w:offsetFrom="page">'
        '  <w:top w:val="single" w:sz="12" w:space="24" w:color="000000"/>'
        '  <w:left w:val="single" w:sz="12" w:space="24" w:color="000000"/>'
        '  <w:bottom w:val="single" w:sz="12" w:space="24" w:color="000000"/>'
        '  <w:right w:val="single" w:sz="12" w:space="24" w:color="000000"/>'
        '</w:pgBorders>'
    )
    sectPr.append(pgBorders)


def set_cell_borders(cell, sz: str = '6', color: str = '000000') -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    old = tcPr.find(qn('w:tcBorders'))
    if old is not None:
        tcPr.remove(old)
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'  <w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        '</w:tcBorders>'
    )
    tcPr.append(borders)


def set_cell_margins(cell, top: int = 65, bottom: int = 65, left: int = 85, right: int = 85) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    old = tcPr.find(qn('w:tcMar'))
    if old is not None:
        tcPr.remove(old)
    mar = parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        f'  <w:top w:w="{top}" w:type="dxa"/>'
        f'  <w:left w:w="{left}" w:type="dxa"/>'
        f'  <w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'  <w:right w:w="{right}" w:type="dxa"/>'
        '</w:tcMar>'
    )
    tcPr.append(mar)


def set_cell_shading(cell, fill_hex: str) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    old = tcPr.find(qn('w:shd'))
    if old is not None:
        tcPr.remove(old)
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def style_table(table, col_widths: List[float], header_bg: str = 'EFEFEF',
                pad: Tuple[int, int, int, int] = (65, 65, 85, 85),
                align_cols: Dict[int, int] | None = None,
                bold_header: bool = True, font_size: float = 12,
                has_header: bool = True) -> None:
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    for r_idx, row in enumerate(table.rows):
        # Prevent table row splitting across pages
        trPr = row._tr.get_or_add_trPr()
        trPr.append(OxmlElement('w:cantSplit'))
        if has_header and r_idx == 0:
            trPr.append(OxmlElement('w:tblHeader'))
        for c_idx, cell in enumerate(row.cells):
            cell.width = Inches(col_widths[c_idx])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_borders(cell)
            set_cell_margins(cell, *pad)
            if has_header and r_idx == 0 and header_bg:
                set_cell_shading(cell, header_bg)
            for p in cell.paragraphs:
                p.paragraph_format.space_before = Pt(0)
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.1
                if align_cols and c_idx in align_cols:
                    p.alignment = align_cols[c_idx]
                for run in p.runs:
                    is_bold = run.bold or (has_header and r_idx == 0 and bold_header)
                    set_run_tnr(run, font_size, bold=bool(is_bold), color=BLACK)


def add_page_number_footer(section) -> None:
    section.different_first_page_header_footer = False
    footer = section.footer
    footer.is_linked_to_previous = False
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    r_prefix = p.add_run('Page ')
    set_run_tnr(r_prefix, 12)

    fld1 = OxmlElement('w:fldChar')
    fld1.set(qn('w:fldCharType'), 'begin')
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = ' PAGE '
    fld2 = OxmlElement('w:fldChar')
    fld2.set(qn('w:fldCharType'), 'separate')
    fld3 = OxmlElement('w:fldChar')
    fld3.set(qn('w:fldCharType'), 'end')

    r_fld = p.add_run()
    set_run_tnr(r_fld, 12)
    r_fld._r.append(fld1)
    r_fld._r.append(instr)
    r_fld._r.append(fld2)
    r_fld._r.append(fld3)


def add_h1(doc: Document, text: str) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_tnr(r, 16, bold=True)


def add_h2(doc: Document, text: str) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_tnr(r, 14, bold=True)


def add_body(doc: Document, text: str, bold_prefix: str = '') -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        set_run_tnr(rb, 12, bold=True)
    r = p.add_run(text)
    set_run_tnr(r, 12)


def add_bullet(doc: Document, lead_in: str, body: str) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.left_indent = Inches(0.35)
    p.paragraph_format.first_line_indent = Inches(-0.18)
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.15
    rb1 = p.add_run('• ')
    set_run_tnr(rb1, 12, bold=True)
    rb2 = p.add_run(lead_in)
    set_run_tnr(rb2, 12, bold=True)
    r = p.add_run(body)
    set_run_tnr(r, 12)


def add_figure(doc: Document, img_path: str, caption: str, width_in: float = 5.65) -> None:
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(6)
    p_img.paragraph_format.space_after = Pt(3)
    p_img.paragraph_format.keep_with_next = True
    p_img.add_run().add_picture(img_path, width=Inches(width_in))

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(0)
    p_cap.paragraph_format.space_after = Pt(8)
    r_cap = p_cap.add_run(caption)
    set_run_tnr(r_cap, 12, bold=True)


def build_frontsheet(doc: Document) -> None:
    sec0 = doc.sections[0]
    sec0.page_width = Inches(8.27)
    sec0.page_height = Inches(11.69)
    sec0.top_margin = Inches(0.65)
    sec0.bottom_margin = Inches(0.60)
    sec0.left_margin = Inches(0.85)
    sec0.right_margin = Inches(0.85)
    sec0.different_first_page_header_footer = True
    add_page_border(sec0)

    def centered_line(text: str, size: float, bold: bool = False, underline: bool = False,
                      color: RGBColor = BLACK, sb: float = 0, sa: float = 2) -> None:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(sb)
        p.paragraph_format.space_after = Pt(sa)
        p.paragraph_format.line_spacing = 1.1
        r = p.add_run(text)
        set_run_tnr(r, size, bold=bold, underline=underline, color=color)

    centered_line('VIDYAVARDHAKA COLLEGE OF ENGINEERING', 16, bold=True, color=NAVY, sa=1)
    centered_line('(Autonomous, affiliated to VTU)', 11, bold=False, color=NAVY, sa=4)
    centered_line('DEPARTMENT OF', 13, bold=True, color=MAROON, sa=1)
    centered_line('COMPUTER SCIENCE AND ENGINEERING', 13, bold=True, color=MAROON, sa=4)

    logo_path = os.path.join(ASSETS, 'vvce_logo.png')
    if os.path.exists(logo_path):
        p_logo = doc.add_paragraph()
        p_logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_logo.paragraph_format.space_before = Pt(2)
        p_logo.paragraph_format.space_after = Pt(1)
        p_logo.add_run().add_picture(logo_path, width=Inches(0.82))

    centered_line('VVCE', 12, bold=True, color=BLACK, sa=5) if not os.path.exists(logo_path) else None
    centered_line('Activity Based Assessment Report', 14, bold=True, color=NAVY, sa=4)
    centered_line('on', 12, bold=True, color=NAVY, sa=4)
    centered_line(PROJECT_TITLE, 15, bold=True, color=BLACK, sa=5)
    centered_line(
        'Submitted in partial fulfillment of the requirement for the completion of V semester of',
        11.5, bold=False, color=BLACK, sa=2
    )
    centered_line('BACHELOR OF ENGINEERING', 13, bold=True, color=NAVY, sa=6)
    centered_line('Submitted by:', 13, bold=True, underline=True, color=MAROON, sa=4)

    # Table 0: Students (3 members)
    students = [
        ('AMOGHA SHIVARAM', '4TV24CS017'),
        ('ANNA JOHNSON', '4TV24CS024'),
        ('ALIYA TABASSUM', '4TV24CS016'),
    ]
    t0 = doc.add_table(rows=1 + len(students), cols=2)
    t0.rows[0].cells[0].paragraphs[0].add_run('Name')
    t0.rows[0].cells[1].paragraphs[0].add_run('USN')
    for idx, (s_name, s_usn) in enumerate(students, start=1):
        t0.rows[idx].cells[0].paragraphs[0].add_run(s_name)
        t0.rows[idx].cells[1].paragraphs[0].add_run(s_usn)
    style_table(
        t0, [3.5, 2.2], header_bg='',
        pad=(32, 32, 75, 75),
        align_cols={0: WD_ALIGN_PARAGRAPH.LEFT, 1: WD_ALIGN_PARAGRAPH.CENTER},
        bold_header=True, font_size=12, has_header=True,
    )
    # Center header 'Name' cell to match frontsheet look
    t0.rows[0].cells[0].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
    # Remove borders on Table 0 to match PayGuard Page 1 clean student list
    for row in t0.rows:
        for cell in row.cells:
            tcPr = cell._tc.get_or_add_tcPr()
            old = tcPr.find(qn('w:tcBorders'))
            if old is not None:
                tcPr.remove(old)
            tcPr.append(parse_xml(
                f'<w:tcBorders {nsdecls("w")}>'
                '  <w:top w:val="none"/><w:left w:val="none"/>'
                '  <w:bottom w:val="none"/><w:right w:val="none"/>'
                '</w:tcBorders>'
            ))

    p_gap = doc.add_paragraph()
    p_gap.paragraph_format.space_before = Pt(0)
    p_gap.paragraph_format.space_after = Pt(0)
    set_run_tnr(p_gap.add_run(''), 6)

    # Table 1: Course Metadata
    meta_rows = [
        ('Course Name', 'Automata Theory'),
        ('Course code', 'BCSAT503'),
        ('CO', 'CO5'),
        ('PO', 'PO5, PO8, PO9, PO11'),
        ('PSO', 'PSO1'),
        ('SDG', 'SDG 9'),
    ]
    t1 = doc.add_table(rows=len(meta_rows), cols=2)
    for idx, (k, v) in enumerate(meta_rows):
        rk = t1.rows[idx].cells[0].paragraphs[0].add_run(k)
        rv = t1.rows[idx].cells[1].paragraphs[0].add_run(v)
        set_run_tnr(rk, 12, bold=True)
        set_run_tnr(rv, 12, bold=True)
    style_table(
        t1, [2.2, 3.6], header_bg='',
        pad=(40, 40, 75, 75),
        align_cols={0: WD_ALIGN_PARAGRAPH.CENTER, 1: WD_ALIGN_PARAGRAPH.CENTER},
        bold_header=False, font_size=12, has_header=False,
    )

    centered_line('Under the guidance of:', 13, bold=True, underline=True, color=MAROON, sb=8, sa=4)
    centered_line('Dr. Chandini S B', 14, bold=True, color=BLACK, sa=1)
    centered_line('Assistant Professor', 14, bold=False, color=BLACK, sa=1)
    centered_line('Dept. of CSE', 14, bold=False, color=BLACK, sa=0)


def build_report(page_map: Dict[str, str]) -> None:
    doc = Document()
    set_default_styles(doc)
    build_frontsheet(doc)

    # Section 1: TOC + Body (Page 2+)
    sec1 = doc.add_section(WD_SECTION.NEW_PAGE)
    sec1.page_width = doc.sections[0].page_width
    sec1.page_height = doc.sections[0].page_height
    sec1.top_margin = Inches(0.85)
    sec1.bottom_margin = Inches(0.85)
    sec1.left_margin = Inches(0.90)
    sec1.right_margin = Inches(0.90)
    sec1.header_distance = Inches(0.45)
    sec1.footer_distance = Inches(0.45)
    add_page_border(sec1)
    add_page_number_footer(sec1)

    # Page 2: Table of Contents
    p_toc_title = doc.add_paragraph()
    p_toc_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_toc_title.paragraph_format.space_before = Pt(0)
    p_toc_title.paragraph_format.space_after = Pt(8)
    set_run_tnr(p_toc_title.add_run('Table of Contents'), 16, bold=True)

    toc_entries = [
        ('1.', 'Introduction', True, '1. Introduction'),
        ('1.1', '   Introduction to Finite & Pushdown Automata', False, '1.1 Introduction to Finite & Pushdown Automata'),
        ('1.2', '   Application of Automata in Coastal Telemetry', False, '1.2 Application of Automata in Coastal Telemetry'),
        ('1.3', '   JFLAP 7.1 XML Modeling & Live Deployment', False, '1.3 JFLAP 7.1 XML Modeling & Live Deployment'),
        ('2.', 'Problem Statement', True, '2. Problem Statement'),
        ('3.', 'System Design — Layer 1 (Minimal Tide DFA)', True, '3. System Design — Layer 1 (Minimal Tide DFA)'),
        ('3.1', '   Formal Specification & Regular Expression', False, '3.1 Formal Specification & Regular Expression'),
        ('3.2', '   DFA State Diagram', False, '3.2 DFA State Diagram'),
        ('3.3', '   Transition Table & Hopcroft Minimization', False, '3.3 Transition Table & Hopcroft Minimization'),
        ('4.', 'System Design — Layer 2 (4-State Pushdown Automaton)', True, '4. System Design — Layer 2 (4-State Pushdown Automaton)'),
        ('4.1', '   Formal 7-Tuple, Chomsky Hierarchy & Proof', False, '4.1 Formal 7-Tuple, Chomsky Hierarchy & Proof'),
        ('4.2', '   PDA State Diagram', False, '4.2 PDA State Diagram'),
        ('4.3', '   PDA Transition Function (6 Rules) & Complexity', False, '4.3 PDA Transition Function (6 Rules) & Complexity'),
        ('5.', 'Output Screenshots & Verification', True, '5. Output Screenshots & Verification'),
        ('5.1', '   Formal DFA Model & Sequence Verification', False, '5.1 Formal DFA Model & Sequence Verification'),
        ('5.2', '   Formal PDA Model & 12-Case Suite (12/12 PASS)', False, '5.2 Formal PDA Model & 12-Case Suite (12/12 PASS)'),
        ('5.3', '   Seasify Web Application Output', False, '5.3 Seasify Web Application Output'),
        ('5.4', '   Geo-Tagged Presentation Photos', False, '5.4 Geo-Tagged Presentation Photos'),
        ('6.', 'References', True, '6. References'),
        ('', 'Assessment Rubric & Evaluation Table', True, 'Assessment & Evaluation Summary'),
    ]

    t_toc = doc.add_table(rows=1 + len(toc_entries), cols=3)
    t_toc.rows[0].cells[0].paragraphs[0].add_run('Section')
    t_toc.rows[0].cells[1].paragraphs[0].add_run('Topic')
    t_toc.rows[0].cells[2].paragraphs[0].add_run('Page No.')
    for i, (sec_num, topic, is_main, key) in enumerate(toc_entries, start=1):
        r0 = t_toc.rows[i].cells[0].paragraphs[0].add_run(sec_num)
        r1 = t_toc.rows[i].cells[1].paragraphs[0].add_run(topic)
        r2 = t_toc.rows[i].cells[2].paragraphs[0].add_run(page_map.get(key, '3'))
        set_run_tnr(r0, 12, bold=is_main)
        set_run_tnr(r1, 12, bold=is_main)
        set_run_tnr(r2, 12, bold=is_main)
    style_table(
        t_toc, [0.65, 4.95, 0.80], header_bg='EFEFEF',
        pad=(35, 35, 75, 75),
        align_cols={0: WD_ALIGN_PARAGRAPH.CENTER, 1: WD_ALIGN_PARAGRAPH.LEFT, 2: WD_ALIGN_PARAGRAPH.CENTER},
        bold_header=True, font_size=12, has_header=True,
    )
    doc.add_page_break()

    # Section 1: Introduction
    add_h1(doc, '1. Introduction')
    add_h2(doc, '1.1 Introduction to Finite & Pushdown Automata')
    add_body(
        doc,
        'Automata theory provides rigorous mathematical models for language recognition and stateful '
        'verification across the Chomsky hierarchy. At Type-3 (Regular Languages), a Deterministic Finite '
        'Automaton (DFA) is a 5-tuple M = (Q, Σ, δ, q0, F) with finite states Q, input alphabet Σ, total '
        'transition function δ: Q × Σ → Q, start state q0, and accepting set F ⊆ Q. Because a DFA uses O(1) '
        'memory and consumes each symbol once, it executes in strictly O(n) time. At Type-2 (Context-Free '
        'Languages), a Deterministic Pushdown Automaton (DPDA) augments finite control with an unbounded '
        'Last-In First-Out (LIFO) stack Γ, formalized as a 7-tuple M_PDA = (Q, Σ, Γ, δ, q0, Z, F). This '
        'stack enables exact counting and balanced structural matching across arbitrarily deep sequences.'
    )

    add_h2(doc, '1.2 Application of Automata in Coastal Telemetry')
    add_body(
        doc,
        'Combining finite-state and pushdown automata yields verifiable, deterministic guarantees for '
        'real-time NOAA CO-OPS coastal water-level telemetry monitoring in Seasify:'
    )
    add_bullet(
        doc,
        'Layer 1 — Deterministic Tidal Event Pattern Recognition (DFA): ',
        'Continuous water-level residuals r(t) = H_obs(t) − H_pred(t) and rates of change v_r(t) are '
        'discretized into oceanographic symbols {Rise, Hold, Fall, Stabilize, Normal}. A minimal 3-state '
        'DFA (plus five companion recognizers) identifies storm surge setups, plateau holds, and ebb '
        'recovery transitions in O(1) memory per gauge.'
    )
    add_bullet(
        doc,
        'Layer 2 — Symmetric Surge–Ebb Mass-Balance Verification (DPDA): ',
        'Verifying whether an elevated coastal surge of n rising intervals (r^n), followed by an arbitrary '
        'tidal plateau (h*), is completely balanced by n matching ebb drainage intervals (f^n) defines '
        'the non-regular language L_PDA = { r^n h* f^n | n ≥ 1 }. A Type-3 DFA cannot enforce equal '
        'depth n = n for unbounded n, whereas a 4-state DPDA resolves this gap in exact O(n) time using '
        'its LIFO stack.'
    )

    add_h2(doc, '1.3 JFLAP 7.1 XML Modeling & Live Deployment')
    add_body(
        doc,
        'Seasify exports standard JFLAP 7.1 (Java Formal Languages and Automata Package) XML artifacts '
        'directly from its Pattern Engine: seasify_tide_dfa.jff (Type-3 FA) and seasify_surge_pda.jff '
        '(Type-2 PDA), together with official batch test suites (dfa_test_inputs.txt and pda_test_inputs.txt). '
        'The complete web application is deployed live on Cloudflare Pages at https://seasify.pages.dev '
        '(source repository: https://github.com/ommd3076/seasify), allowing interactive browser-based '
        'execution and verification of both automata layers.'
    )

    # Section 2: Problem Statement
    add_h1(doc, '2. Problem Statement')
    add_body(
        doc,
        'Coastal water-level monitoring platforms face two distinct formal verification challenges when '
        'analyzing non-tidal storm surges from NOAA tide gauges. First, heuristic threshold alerts fire '
        'noisy false positives on transient wave spikes and fail to track ordered phase progression '
        '(Normal → Elevated → Recovery). Second, determining whether a coastal basin has fully drained '
        'back to astronomical mass equilibrium after an arbitrary-duration storm surge requires matching '
        'n accumulation steps against n drainage steps (L_PDA = { r^n h* f^n | n ≥ 1 }), a non-regular '
        'problem beyond the O(1) memory capacity of finite automata.'
    )
    add_body(
        doc,
        'Seasify resolves both challenges via a dual-layer automata architecture: (1) Layer 1 deterministic '
        'finite automata compiled from regular expressions via Thompson NFA construction, subset '
        'determinization, and Hopcroft minimization, and (2) a Layer 2 4-state, 6-rule Deterministic '
        'Pushdown Automaton verifying exact surge–ebb symmetry against under-drained flooding, negative '
        'blowout over-drainage, and spurious re-surge cycles.'
    )

    # Section 3: System Design — Layer 1
    add_h1(doc, '3. System Design — Layer 1 (Minimal Tide DFA)')
    add_h2(doc, '3.1 Formal Specification & Regular Expression')
    add_body(
        doc,
        'The primary Layer 1 storm-pulse recognizer (Elevated Tide Event with Recovery) is formalized '
        'as M_DFA = (Q, Σ, δ, q0, F), where:'
    )
    add_bullet(
        doc,
        'State Set Q = {S0, S1, S2}: ',
        'S0 (Normal / Start — residual within ±0.20 m baseline), S1 (Elevated — sustained positive '
        'residual > +0.20 m), and S2 (Recovery / Accepting — active ebb discharge Δh ≤ −0.20 m/hr).'
    )
    add_bullet(
        doc,
        'Input Alphabet Σ = {Rise, Hold, Fall, Stabilize, Normal}: ',
        'Discretized from raw NOAA 6-minute telemetry with a ±0.02 m boundary hysteresis band to eliminate '
        'sensor chatter.'
    )
    add_bullet(
        doc,
        'Regular Expression: ',
        'L(M_DFA) = ( Normal* · Rise · Hold* · Fall+ · Stabilize )* · Normal* · Rise · Hold* · Fall+, '
        'recognizing every storm surge setup followed by falling recovery discharge.'
    )

    add_h2(doc, '3.2 DFA State Diagram')
    add_body(
        doc,
        'Figure 3.1 illustrates the Layer 1 Minimal Tide DFA diagram rendered from seasify_tide_dfa.jff.'
    )
    add_figure(
        doc,
        os.path.join(SHOTS, 'diagram_dfa_jff.png'),
        'Figure 3.1: Layer 1 — 3-State Tide Recovery DFA Rendered from seasify_tide_dfa.jff',
        width_in=5.65,
    )

    add_h2(doc, '3.3 Transition Table & Hopcroft Minimization')
    add_body(
        doc,
        'Table 3.1 lists the deterministic transition rules of the Elevated Tide Recovery DFA. Every state '
        'pair in {S0, S1, S2} is pairwise distinguishable: S2 is separated from {S0, S1} by ε (accepting '
        'vs. non-accepting), and S0 is separated from S1 by Fall (S1 transitions to S2 on Fall, whereas '
        'S0 does not). Seasify’s Hopcroft partition refiner preserves distinct accepting labels when '
        'combining multiple oceanographic patterns.'
    )

    t_dfa = doc.add_table(rows=7, cols=4)
    dfa_headers = ['Current State', 'Input Symbol (σ)', 'Next State δ(q, σ)', 'Oceanographic Condition']
    for c, h in enumerate(dfa_headers):
        t_dfa.rows[0].cells[c].paragraphs[0].add_run(h)
    dfa_rows = [
        ('→ S0 (Normal)', 'Normal', 'S0 (Normal)', 'Residual within ±0.20 m baseline'),
        ('→ S0 (Normal)', 'Rise', 'S1 (Elevated)', 'Δh ≥ +0.20 m/hr or residual > +0.20 m'),
        ('S1 (Elevated)', 'Hold', 'S1 (Elevated)', 'Residual > +0.20 m and |Δh| < 0.10 m/hr'),
        ('S1 (Elevated)', 'Fall', 'S2 (Recovery)', 'Ebb discharge Δh ≤ −0.20 m/hr [Accept]'),
        ('* S2 (Recovery)', 'Fall', 'S2 (Recovery)', 'Continued downward discharge [Accept]'),
        ('* S2 (Recovery)', 'Stabilize', 'S0 (Normal)', '|Δh| < 0.10 m/hr; baseline restored'),
    ]
    for r_i, row_vals in enumerate(dfa_rows, start=1):
        for c_i, val in enumerate(row_vals):
            t_dfa.rows[r_i].cells[c_i].paragraphs[0].add_run(val)
    style_table(
        t_dfa, [1.45, 1.25, 1.35, 2.35], header_bg='EFEFEF',
        align_cols={0: WD_ALIGN_PARAGRAPH.LEFT, 1: WD_ALIGN_PARAGRAPH.CENTER, 2: WD_ALIGN_PARAGRAPH.LEFT, 3: WD_ALIGN_PARAGRAPH.LEFT},
    )

    # Section 4: System Design — Layer 2 (4-State PDA)
    add_h1(doc, '4. System Design — Layer 2 (4-State Pushdown Automaton)')
    add_h2(doc, '4.1 Formal 7-Tuple, Chomsky Hierarchy & Proof')
    add_body(
        doc,
        'The Layer 2 Surge–Ebb Mass-Balance Verifier is formalized as a Deterministic Pushdown Automaton '
        'M_PDA = (Q, Σ, Γ, δ, q0, Z, F):'
    )
    add_bullet(
        doc,
        'States Q = {q0, q1, q2, q3} (|Q| = 4): ',
        'q0 (BASELINE / Start), q1 (SURGE_CLIMB — pushes X on Rise and preserves X on Hold), '
        'q2 (EBB_DRAIN — pops X on Fall), and q3 (EQUILIBRIUM / Accepting, F = {q3}).'
    )
    add_bullet(
        doc,
        'Input & Stack Alphabets: ',
        'Input alphabet Σ = {r, h, f} (Rise, Hold, Fall) and stack alphabet Γ = {Z, X}, where Z is the '
        'initial bottom-of-stack sentinel and X represents one discrete unit of elevated surge volume.'
    )
    add_bullet(
        doc,
        'Decided Language & Chomsky Classification: ',
        'L(M_PDA) = { r^n h* f^n | n ≥ 1 } (Type-2 Context-Free Language). Unlike a Type-3 DFA, which '
        'is restricted to O(1) state memory, M_PDA uses its LIFO stack to enforce exact surge–ebb '
        'symmetry across any positive storm duration n.'
    )

    # Chomsky Hierarchy Table
    t_ch = doc.add_table(rows=3, cols=4)
    for c, h in enumerate(['Layer', 'Automaton Model', 'Chomsky Class', 'Language & Memory Bound']):
        t_ch.rows[0].cells[c].paragraphs[0].add_run(h)
    ch_rows = [
        ('Layer 1', '3-State Minimal DFA', 'Type-3 (Regular)', 'Event motifs over {Rise, Hold, Fall, Stabilize, Normal}; O(1) space'),
        ('Layer 2', '4-State DPDA', 'Type-2 (Context-Free)', 'L_PDA = { r^n h* f^n | n ≥ 1 }; O(n) time, O(n) stack space'),
    ]
    for r_i, row_vals in enumerate(ch_rows, start=1):
        for c_i, val in enumerate(row_vals):
            t_ch.rows[r_i].cells[c_i].paragraphs[0].add_run(val)
    style_table(
        t_ch, [0.85, 1.55, 1.55, 2.45], header_bg='EFEFEF',
        align_cols={0: WD_ALIGN_PARAGRAPH.CENTER, 1: WD_ALIGN_PARAGRAPH.LEFT, 2: WD_ALIGN_PARAGRAPH.LEFT, 3: WD_ALIGN_PARAGRAPH.LEFT},
    )

    add_body(
        doc,
        'Assume for contradiction that L_PDA = { r^n h* f^n | n ≥ 1 } is regular with pumping length '
        'p ≥ 1, and choose witness string s = r^p f^p ∈ L_PDA (|s| = 2p ≥ p). By the Regular Pumping '
        'Lemma, s = x y z with |xy| ≤ p and |y| ≥ 1. Because |xy| ≤ p, the substring y consists strictly '
        'of k ≥ 1 Rise symbols (y = r^k). Pumping i = 2 yields x y^2 z = r^(p+k) f^p, which has strictly '
        'more rises than falls (p + k > p) and therefore x y^2 z ∉ L_PDA. This contradiction proves '
        'L_PDA is non-regular and strictly requires a Pushdown Automaton.',
        bold_prefix='Non-Regularity Proof (Pumping Lemma): ',
    )

    add_h2(doc, '4.2 PDA State Diagram')
    add_body(
        doc,
        'Figure 4.1 shows the complete 4-state, 6-transition Deterministic Pushdown Automaton rendered '
        'from seasify_surge_pda.jff.'
    )
    add_figure(
        doc,
        os.path.join(SHOTS, 'diagram_pda_jff.png'),
        'Figure 4.1: Layer 2 — 4-State Deterministic Pushdown Automaton Rendered from seasify_surge_pda.jff',
        width_in=5.65,
    )

    add_h2(doc, '4.3 PDA Transition Function (6 Rules) & Complexity')
    add_body(
        doc,
        'Table 4.1 defines all 6 deterministic transition rules δ(q, read, pop) = (q′, push). Because at '
        'most one transition applies for every reachable (state, input/ε, stack-top) triple and q3 has no '
        'outgoing transitions, M_PDA is strictly deterministic. For an input sequence of length n, M_PDA '
        'halts in at most n + 1 steps (O(n) time) and requires at most n + 1 stack cells (O(n) space).'
    )

    t_pda = doc.add_table(rows=7, cols=5)
    pda_headers = ['Rule', 'From → To', 'Read, Pop / Push', 'Stack Operation', 'Oceanographic Role']
    for c, h in enumerate(pda_headers):
        t_pda.rows[0].cells[c].paragraphs[0].add_run(h)
    pda_rows = [
        ('T1', 'q0 → q1', 'r, Z / XZ', 'Push X onto Z', 'Surge onset (n ≥ 1); start accumulation'),
        ('T2', 'q1 → q1', 'r, X / XX', 'Push X', 'Continued Rise; increment surge depth'),
        ('T3', 'q1 → q1', 'h, X / X', 'No-op (keep X)', 'Plateau Hold; stack unchanged'),
        ('T4', 'q1 → q2', 'f, X / ε', 'Pop X', 'Ebb onset; drain first surge unit'),
        ('T5', 'q2 → q2', 'f, X / ε', 'Pop X', 'Continued Fall; drain one unit per step'),
        ('T6', 'q2 → q3', 'ε, Z / Z', 'Confirm Z', 'Bottom sentinel exposed; accept equilibrium'),
    ]
    for r_i, row_vals in enumerate(pda_rows, start=1):
        for c_i, val in enumerate(row_vals):
            t_pda.rows[r_i].cells[c_i].paragraphs[0].add_run(val)
    style_table(
        t_pda, [0.55, 0.95, 1.25, 1.25, 2.40], header_bg='EFEFEF',
        align_cols={0: WD_ALIGN_PARAGRAPH.CENTER, 1: WD_ALIGN_PARAGRAPH.CENTER, 2: WD_ALIGN_PARAGRAPH.CENTER, 3: WD_ALIGN_PARAGRAPH.LEFT, 4: WD_ALIGN_PARAGRAPH.LEFT},
    )

    # Section 5: Output Screenshots & Verification
    add_h1(doc, '5. Output Screenshots & Verification')
    add_h2(doc, '5.1 Formal DFA Model & Sequence Verification')
    add_body(
        doc,
        'The Layer 1 DFA model (seasify_tide_dfa.jff) and Seasify’s Pattern Engine were verified across '
        '8 canonical tidal sequences in dfa_test_inputs.txt and 312 automated Vitest unit/integration '
        'tests (20/20 test files passing), confirming storm surge recognition, plateau tracking, '
        'recovery acceptance, and baseline stabilization.'
    )

    add_h2(doc, '5.2 Formal PDA Model & 12-Case Suite (12/12 PASS)')
    add_body(
        doc,
        'Table 5.1 summarizes the official 12-case verification suite (pda_test_inputs.txt) executed '
        'against seasify_surge_pda.jff and Seasify’s TypeScript DPDA simulator, achieving 12/12 PASS '
        'across balanced surges, plateau holds, under-drained surges, over-drainage blowouts, '
        'multi-cycle re-surges, and empty input.'
    )

    t_cases = doc.add_table(rows=13, cols=6)
    case_headers = ['ID', 'Input', 'Category', 'Verdict', 'Final', 'Status']
    for c, h in enumerate(case_headers):
        t_cases.rows[0].cells[c].paragraphs[0].add_run(h)
    case_rows = [
        ('P01', 'rf', 'Accept (Minimal n=1)', 'ACCEPT', 'q3', 'PASS'),
        ('P02', 'rhf', 'Accept (Plateau n=1)', 'ACCEPT', 'q3', 'PASS'),
        ('P03', 'rrhhff', 'Accept (Balanced n=2)', 'ACCEPT', 'q3', 'PASS'),
        ('P04', 'rrrfff', 'Accept (Steep n=3)', 'ACCEPT', 'q3', 'PASS'),
        ('P05', 'rrrhfff', 'Accept (Surge Pulse n=3)', 'ACCEPT', 'q3', 'PASS'),
        ('P06', 'rrrrhhhhffff', 'Accept (Major Storm n=4)', 'ACCEPT', 'q3', 'PASS'),
        ('P07', 'rrrhhhf', 'Reject (Under-Drained)', 'REJECT', 'q2', 'PASS'),
        ('P08', 'rff', 'Reject (Over-Drainage)', 'REJECT', 'q3', 'PASS'),
        ('P09', 'rrf', 'Reject (Unbalanced Surge)', 'REJECT', 'q2', 'PASS'),
        ('P10', 'rfrf', 'Reject (Multi-Cycle Re-Surge)', 'REJECT', 'q3', 'PASS'),
        ('P11', 'hff', 'Reject (No Prior Surge)', 'REJECT', 'q0', 'PASS'),
        ('P12', 'ε', 'Reject (Empty Pulse)', 'REJECT', 'q0', 'PASS'),
    ]
    for r_i, row_vals in enumerate(case_rows, start=1):
        for c_i, val in enumerate(row_vals):
            t_cases.rows[r_i].cells[c_i].paragraphs[0].add_run(val)
    style_table(
        t_cases, [0.55, 1.25, 2.25, 0.85, 0.65, 0.85], header_bg='EFEFEF',
        align_cols={0: WD_ALIGN_PARAGRAPH.CENTER, 1: WD_ALIGN_PARAGRAPH.LEFT, 2: WD_ALIGN_PARAGRAPH.LEFT,
                    3: WD_ALIGN_PARAGRAPH.CENTER, 4: WD_ALIGN_PARAGRAPH.CENTER, 5: WD_ALIGN_PARAGRAPH.CENTER},
    )

    add_h2(doc, '5.3 Seasify Web Application Output')
    add_body(
        doc,
        'Figures 5.1 through 5.6 show the live Seasify React + TypeScript application (deployed on '
        'Cloudflare Pages at https://seasify.pages.dev and hosted at https://github.com/ommd3076/seasify) '
        'running across coastal telemetry monitoring, Layer 1 DFA pattern recognition, and Layer 2 DPDA '
        'side-by-side stack simulation and 12-case batch verification.'
    )

    add_figure(
        doc,
        os.path.join(SHOTS, 'app_overview.png'),
        'Figure 5.1: Seasify Coastal Telemetry Overview Dashboard',
        width_in=5.65,
    )
    add_figure(
        doc,
        os.path.join(SHOTS, 'app_dfa_lab.png'),
        'Figure 5.2: Pattern Engine — Layer 1 DFA Pattern Recognizer & Transition Table',
        width_in=5.65,
    )
    add_figure(
        doc,
        os.path.join(SHOTS, 'app_pda_accept.png'),
        'Figure 5.3: Pattern Engine — Layer 2 DPDA Accepting Balanced Surge "rrhhff" at q3',
        width_in=5.65,
    )
    add_figure(
        doc,
        os.path.join(SHOTS, 'app_pda_step.png'),
        'Figure 5.4: Layer 2 DPDA Mid-Step Execution Showing Live LIFO Stack Tower [X, X, Z]',
        width_in=5.65,
    )
    add_figure(
        doc,
        os.path.join(SHOTS, 'app_pda_reject.png'),
        'Figure 5.5: Layer 2 DPDA Rejecting Under-Drained Surge "rrrhhhf" with 2X Un-Drained',
        width_in=5.65,
    )
    add_figure(
        doc,
        os.path.join(SHOTS, 'app_pda_batch.png'),
        'Figure 5.6: Layer 2 DPDA Official 12-Case Batch Verification Suite (12/12 PASS)',
        width_in=5.65,
    )

    add_h2(doc, '5.4 Geo-Tagged Presentation Photos')
    add_body(
        doc,
        'Reserved section for geo-tagged team demonstration and evaluation photographs.'
    )
    t_ph = doc.add_table(rows=1, cols=1)
    p_ph = t_ph.rows[0].cells[0].paragraphs[0]
    p_ph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_ph.paragraph_format.space_before = Pt(36)
    p_ph.paragraph_format.space_after = Pt(36)
    r_ph = p_ph.add_run('[Insert Geo-Tagged Presentation Photos Here]')
    set_run_tnr(r_ph, 12, italic=True, color=MUTED)
    style_table(t_ph, [6.2], header_bg='', align_cols={0: WD_ALIGN_PARAGRAPH.CENTER}, has_header=False)
    # Restore muted color inside placeholder cell
    set_run_tnr(t_ph.rows[0].cells[0].paragraphs[0].runs[0], 12, italic=True, color=MUTED)

    # Section 6: References
    add_h1(doc, '6. References')
    refs = [
        '[1] J. E. Hopcroft, R. Motwani, and J. D. Ullman, Introduction to Automata Theory, Languages, '
        'and Computation, 3rd ed. Boston, MA, USA: Pearson Addison-Wesley, 2006.',
        '[2] M. Sipser, Introduction to the Theory of Computation, 3rd ed. Boston, MA, USA: Cengage '
        'Learning, 2012.',
        '[3] P. Linz, An Introduction to Formal Languages and Automata, 6th ed. Burlington, MA, USA: '
        'Jones & Bartlett Learning, 2016.',
        '[4] S. H. Rodger and T. W. Finley, JFLAP: An Interactive Formal Languages and Automata '
        'Package. Sudbury, MA, USA: Jones and Bartlett Publishers, 2006.',
        '[5] National Oceanic and Atmospheric Administration (NOAA), CO-OPS Center for Operational '
        'Oceanographic Products and Services — Tides & Currents Water-Level Data API, 2025.',
    ]
    for ref in refs:
        add_body(doc, ref)

    # Final Page: Assessment & Evaluation Summary
    doc.add_page_break()
    add_h1(doc, 'Assessment & Evaluation Summary')
    add_body(
        doc,
        'Activity Based Assessment (ABA) evaluation rubric for Automata Theory (BCSAT503):'
    )
    t_rubric = doc.add_table(rows=5, cols=5)
    r_headers = [
        'Criteria',
        'Max. marks',
        'AMOGHA\nSHIVARAM\n4TV24CS017',
        'ANNA\nJOHNSON\n4TV24CS024',
        'ALIYA\nTABASSUM\n4TV24CS016',
    ]
    for c, h in enumerate(r_headers):
        t_rubric.rows[0].cells[c].paragraphs[0].add_run(h)
    rubric_rows = [
        ('Design, Code and Demonstrate', '15', '', '', ''),
        ('Report', '5', '', '', ''),
        ('Total', '20', '', '', ''),
        ('Scaled', '10', '', '', ''),
    ]
    for r_i, row_vals in enumerate(rubric_rows, start=1):
        for c_i, val in enumerate(row_vals):
            run = t_rubric.rows[r_i].cells[c_i].paragraphs[0].add_run(val)
            set_run_tnr(run, 12, bold=True)
    style_table(
        t_rubric, [1.65, 0.85, 1.30, 1.30, 1.30], header_bg='EFEFEF',
        align_cols={
            0: WD_ALIGN_PARAGRAPH.LEFT,
            1: WD_ALIGN_PARAGRAPH.CENTER,
            2: WD_ALIGN_PARAGRAPH.CENTER,
            3: WD_ALIGN_PARAGRAPH.CENTER,
            4: WD_ALIGN_PARAGRAPH.CENTER,
        },
    )

    doc.save(OUT_DOCX)


def export_pdf() -> None:
    subprocess.run(
        [SOFFICE, '--headless', '--convert-to', 'pdf', '--outdir', ROOT, OUT_DOCX],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )


def parse_toc_pages(pdf_path: str) -> Dict[str, str]:
    reader = PdfReader(pdf_path)
    targets = [
        '1. Introduction',
        '1.1 Introduction to Finite & Pushdown Automata',
        '1.2 Application of Automata in Coastal Telemetry',
        '1.3 JFLAP 7.1 XML Modeling & Live Deployment',
        '2. Problem Statement',
        '3. System Design — Layer 1 (Minimal Tide DFA)',
        '3.1 Formal Specification & Regular Expression',
        '3.2 DFA State Diagram',
        '3.3 Transition Table & Hopcroft Minimization',
        '4. System Design — Layer 2 (4-State Pushdown Automaton)',
        '4.1 Formal 7-Tuple, Chomsky Hierarchy & Proof',
        '4.2 PDA State Diagram',
        '4.3 PDA Transition Function (6 Rules) & Complexity',
        '5. Output Screenshots & Verification',
        '5.1 Formal DFA Model & Sequence Verification',
        '5.2 Formal PDA Model & 12-Case Suite (12/12 PASS)',
        '5.3 Seasify Web Application Output',
        '5.4 Geo-Tagged Presentation Photos',
        '6. References',
        'Assessment & Evaluation Summary',
    ]
    found: Dict[str, str] = {}
    # Start scanning from page index 2 (Page 3) so TOC itself is skipped
    for idx in range(2, len(reader.pages)):
        text = reader.pages[idx].extract_text() or ''
        norm = ' '.join(text.split())
        for t in targets:
            if t not in found and t in norm:
                found[t] = str(idx + 1)
    return found


def main() -> None:
    # Pass 1: placeholder TOC numbers
    initial_map: Dict[str, str] = {}
    build_report(initial_map)
    export_pdf()
    exact_map = parse_toc_pages(OUT_PDF)
    print('Pass 1 TOC pages:', exact_map)

    # Pass 2: rebuild with exact PDF page numbers and re-export PDF
    build_report(exact_map)
    export_pdf()
    reader = PdfReader(OUT_PDF)
    print(f'Final PDF generated: {OUT_PDF} ({len(reader.pages)} pages)')


if __name__ == '__main__':
    main()
