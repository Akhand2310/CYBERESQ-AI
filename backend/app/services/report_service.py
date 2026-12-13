import io
import os
from datetime import datetime, timezone
from typing import List
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.models.investigation import Investigation


def _register_unicode_font() -> str:
    """Register a Unicode font (supporting Devanagari/Hindi if available on host), else Helvetica."""
    candidates = [
        ("NirmalaUI", r"C:\Windows\Fonts\Nirmala.ttf"),
        ("NirmalaUI", r"C:\Windows\Fonts\NirmalaS.ttf"),
        ("ArialUnicode", r"C:\Windows\Fonts\arial.ttf"),
        ("DejaVuSans", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
        ("NotoSansDevanagari", "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf"),
    ]
    for font_name, path in candidates:
        if os.path.exists(path):
            try:
                if font_name not in pdfmetrics.getRegisteredFontNames():
                    pdfmetrics.registerFont(TTFont(font_name, path))
                return font_name
            except Exception:
                continue
    return "Helvetica"


def _p(text: str, style: ParagraphStyle) -> Paragraph:
    safe = escape(str(text or "")).replace("\n", "<br/>")
    return Paragraph(safe, style)


def _risk_color(level: str | None) -> colors.Color:
    mapping = {
        "Critical": colors.HexColor("#DC2626"),
        "High": colors.HexColor("#EA580C"),
        "Medium": colors.HexColor("#D97706"),
        "Low": colors.HexColor("#16A34A"),
    }
    return mapping.get(level or "", colors.HexColor("#52525B"))


def generate_investigation_pdf(investigation: Investigation) -> bytes:
    """Render a structured cybersecurity investigation dossier as a downloadable PDF."""
    buffer = io.BytesIO()
    base_font = _register_unicode_font()

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"CYBERESQ-AI Report - {investigation.case_number}",
        author="CYBERESQ-AI Platform",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "CyberTitle",
        parent=styles["Heading1"],
        fontName=base_font,
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#FFFFFF"),
    )
    subtitle_style = ParagraphStyle(
        "CyberSubtitle",
        parent=styles["Normal"],
        fontName=base_font,
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#D4D4D8"),
    )
    h2_style = ParagraphStyle(
        "CyberH2",
        parent=styles["Heading2"],
        fontName=base_font,
        fontSize=12,
        leading=16,
        spaceBefore=10,
        spaceAfter=4,
        textColor=colors.HexColor("#991B1B"),
    )
    body_style = ParagraphStyle(
        "CyberBody",
        parent=styles["Normal"],
        fontName=base_font,
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor("#18181B"),
    )
    small_muted = ParagraphStyle(
        "CyberSmall",
        parent=styles["Normal"],
        fontName=base_font,
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor("#52525B"),
    )

    story: List[object] = []

    # 1. Header Banner
    generated_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    header_table = Table(
        [
            [_p("CYBERESQ-AI // INVESTIGATION REPORT", title_style)],
            [
                _p(
                    f"Case Reference: {investigation.case_number} | Generated: {generated_utc} | "
                    f"Language: {investigation.preferred_language}",
                    subtitle_style,
                )
            ],
        ],
        colWidths=[178 * mm],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#111114")),
                ("LINEBELOW", (0, 1), (-1, 1), 2.5, colors.HexColor("#DC2626")),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (0, 0), 10),
                ("BOTTOMPADDING", (0, 1), (0, 1), 10),
            ]
        )
    )
    story.append(header_table)
    story.append(Spacer(1, 8))

    if investigation.is_sample_data:
        story.append(
            _p(
                "<b>NOTICE:</b> This record is marked as demonstration/sample data rather than an organic user incident.",
                small_muted,
            )
        )
        story.append(Spacer(1, 4))

    # 2. Investigation Details & Risk Overview
    story.append(_p("1. INVESTIGATION OVERVIEW", h2_style))
    risk_lvl = investigation.risk_level or "Not Assessed"
    risk_score_str = f"{investigation.risk_score}/100" if investigation.risk_score is not None else "N/A"
    overview_rows = [
        ["Title", _p(investigation.title, body_style)],
        ["Case Number", _p(investigation.case_number, body_style)],
        ["Investigation Status", _p(investigation.status, body_style)],
        ["AI Analysis Status", _p(investigation.ai_status, body_style)],
        ["Incident Date (Reported)", _p(investigation.incident_date or "Not provided", body_style)],
        [
            "Incident Classification (AI)",
            _p(investigation.incident_classification or investigation.user_selected_category or "Unclassified", body_style),
        ],
        ["Risk Level (AI-Assessed)", _p(f"<b>{risk_lvl}</b>", body_style)],
        ["Risk Score (AI-Assessed)", _p(risk_score_str, body_style)],
        ["Confidence Level", _p(investigation.confidence_level or "N/A", body_style)],
    ]
    overview_table = Table(overview_rows, colWidths=[52 * mm, 126 * mm])
    overview_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D4D4D8")),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F4F4F5")),
                ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#27272A")),
                ("FONTNAME", (0, 0), (-1, -1), base_font),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("TEXTCOLOR", (1, 6), (1, 6), _risk_color(investigation.risk_level)),
            ]
        )
    )
    story.append(overview_table)
    story.append(Spacer(1, 6))

    # 3. User-Submitted Incident Description
    story.append(_p("2. USER-SUBMITTED DESCRIPTION (DIRECT EVIDENCE)", h2_style))
    story.append(_p(investigation.description, body_style))
    story.append(Spacer(1, 6))

    # 4. AI Analysis & Findings
    story.append(_p("3. AI INVESTIGATION FINDINGS [AI-GENERATED INTERPRETATION]", h2_style))
    ai = investigation.ai_analysis
    if ai and ai.status == "Completed":
        story.append(_p(f"<b>Summary (Model: {ai.model_name}):</b> {ai.investigation_summary or 'N/A'}", body_style))
        story.append(Spacer(1, 4))
        story.append(_p(f"<b>Risk Assessment Rationale:</b> {ai.risk_explanation or 'N/A'}", body_style))
        story.append(Spacer(1, 4))

        if ai.suspicious_patterns:
            story.append(_p("<b>Detected Suspicious Patterns:</b>", body_style))
            for pat in ai.suspicious_patterns:
                story.append(_p(f"• {pat}", body_style))
            story.append(Spacer(1, 4))

        if ai.evidence_supporting_findings:
            story.append(_p("<b>Findings Mapped to Observations:</b>", body_style))
            for item in ai.evidence_supporting_findings:
                prov = "Direct Evidence" if item.get("provenance") == "evidence_direct" else "AI Interpretation"
                story.append(
                    _p(
                        f"• [{prov}] <b>{item.get('finding', '')}</b> — {item.get('supporting_observation', '')}",
                        body_style,
                    )
                )
    else:
        msg = ai.error_message if ai and ai.error_message else "AI analysis has not been completed for this case."
        story.append(_p(msg, body_style))

    story.append(Spacer(1, 6))

    # 5. Evidence Summary
    story.append(_p("4. SUBMITTED EVIDENCE METADATA", h2_style))
    if investigation.evidence_items:
        ev_rows = [["Filename", "Type", "Size (Bytes)", "Status", "SHA-256 (Prefix)"]]
        for ev in investigation.evidence_items:
            ev_rows.append(
                [
                    _p(ev.original_filename, small_muted),
                    _p(ev.evidence_type.upper(), small_muted),
                    _p(str(ev.file_size_bytes), small_muted),
                    _p(ev.extraction_status, small_muted),
                    _p((ev.sha256_hash or "")[:16], small_muted),
                ]
            )
        ev_table = Table(ev_rows, colWidths=[58 * mm, 22 * mm, 24 * mm, 36 * mm, 38 * mm])
        ev_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#18181B")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D4D4D8")),
                    ("FONTNAME", (0, 0), (-1, -1), base_font),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(ev_table)
    else:
        story.append(_p("No file attachments submitted; text description only.", small_muted))

    story.append(Spacer(1, 6))

    # 6. Extracted Indicators
    story.append(_p("5. EXTRACTED INDICATORS (UNVERIFIED OBSERVABLES)", h2_style))
    if investigation.indicators:
        ind_rows = [["Type", "Observed Value", "Source Origin", "Verification Status"]]
        for ind in investigation.indicators:
            origin_label = "Direct Evidence" if ind.source_origin == "evidence_direct" else "AI-Inferred"
            ind_rows.append(
                [
                    _p(ind.indicator_type.upper(), small_muted),
                    _p(ind.value, small_muted),
                    _p(origin_label, small_muted),
                    _p("Unverified Source", small_muted),
                ]
            )
        ind_table = Table(ind_rows, colWidths=[26 * mm, 76 * mm, 32 * mm, 44 * mm])
        ind_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#18181B")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D4D4D8")),
                    ("FONTNAME", (0, 0), (-1, -1), base_font),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(ind_table)
    else:
        story.append(_p("No URLs, emails, phone numbers, or indicators extracted.", small_muted))

    story.append(Spacer(1, 6))

    # 7. Action Recommendations
    provenance_labels = {
        "verified_official_source": "Verified Official Source",
        "platform_guidance": "Platform Guidance",
        "ai_generated_recommendation": "AI-Generated Recommendation",
        "unverified_source": "Unverified Source",
    }
    story.append(_p("6. RECOMMENDED SAFETY ACTION PLAN", h2_style))
    if investigation.actions:
        for tier_key, tier_label in (
            ("immediate", "Immediate Actions"),
            ("follow_up", "Follow-Up Actions"),
            ("reporting", "Official Reporting Options"),
        ):
            tier_items = [a for a in investigation.actions if a.tier == tier_key]
            if tier_items:
                story.append(_p(f"<b>{tier_label}:</b>", body_style))
                for act in tier_items:
                    url_note = f" ({act.official_url})" if act.official_url else ""
                    prov_lbl = provenance_labels.get(act.source_origin, "Unverified Source")
                    story.append(
                        _p(
                            f"• [{act.status.upper()} | {prov_lbl}] <b>{act.title}</b>: {act.description}{url_note}",
                            body_style,
                        )
                    )
                story.append(Spacer(1, 3))
    else:
        story.append(_p("No specific recommendations recorded yet.", small_muted))

    # 8. Limitations & Unverified Information
    story.append(_p("7. VERIFICATION LIMITATIONS & TRANSPARENCY NOTICE", h2_style))
    if ai and ai.unverified_information:
        story.append(_p("<b>Information That Could Not Be Verified:</b>", body_style))
        for unk in ai.unverified_information:
            story.append(_p(f"• {unk}", body_style))
        story.append(Spacer(1, 4))

    limitations_text = (
        ai.limitations_and_uncertainty
        if ai and ai.limitations_and_uncertainty
        else (
            "CYBERESQ-AI does not visit external suspicious URLs, execute uploaded files, or query live "
            "external threat-intelligence feeds. AI-generated findings are probabilistic guidance and do not "
            "constitute legal or forensic proof."
        )
    )
    story.append(_p(limitations_text, small_muted))

    doc.build(story)
    return buffer.getvalue()
