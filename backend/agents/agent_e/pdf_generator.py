"""
PDF Report Generator
====================
Generates branded PDF reports using ReportLab.

Reports include:
  - Project overview and metadata
  - Extracted fields summary
  - Compliance score and gaps
  - Alerts and recommendations
  - Timeline and milestones
"""

from typing import Dict, Any
import os
from datetime import datetime
from xml.sax.saxutils import escape
import tempfile
from backend.core.clock import utc_now
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, Image
)
from reportlab.lib.enums import TA_CENTER, TA_LEFT


class ReportGenerator:
    """PDF report generator using ReportLab."""

    def __init__(self):
        self.styles = getSampleStyleSheet()
        self._setup_custom_styles()

    def _setup_custom_styles(self):
        """Create custom paragraph styles for a premium layout."""
        self.styles.add(ParagraphStyle(
            name='ExecutiveTitle',
            parent=self.styles['Heading1'],
            fontSize=28,
            textColor=colors.HexColor('#0f172a'),  # Slate 900
            spaceAfter=20,
            alignment=TA_CENTER,
            fontName='Helvetica-Bold'
        ))
        self.styles.add(ParagraphStyle(
            name='ExecutiveSubtitle',
            parent=self.styles['Normal'],
            fontSize=12,
            textColor=colors.HexColor('#64748b'),  # Slate 500
            spaceAfter=30,
            alignment=TA_CENTER
        ))
        self.styles.add(ParagraphStyle(
            name='SectionHeader',
            parent=self.styles['Heading2'],
            fontSize=16,
            textColor=colors.HexColor('#1e40af'),  # Blue 800
            spaceAfter=12,
            spaceBefore=20,
            fontName='Helvetica-Bold'
        ))
        self.styles.add(ParagraphStyle(
            name='AlertBox',
            parent=self.styles['Normal'],
            fontSize=11,
            textColor=colors.HexColor('#7f1d1d'),  # Red 900
            backColor=colors.HexColor('#fef2f2'),  # Red 50
            borderPadding=10,
            borderColor=colors.HexColor('#f87171'),  # Red 400
            borderWidth=1,
            spaceAfter=8
        ))
        self.styles.add(ParagraphStyle(
            name='KeyMetricLabel',
            parent=self.styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#64748b'),
            alignment=TA_CENTER
        ))
        self.styles.add(ParagraphStyle(
            name='KeyMetricValue',
            parent=self.styles['Normal'],
            fontSize=20,
            textColor=colors.HexColor('#0f172a'),
            alignment=TA_CENTER,
            fontName='Helvetica-Bold',
            spaceAfter=10
        ))

    async def generate_project_report(
        self,
        project_id: str,
        project_data: Dict[str, Any]
    ) -> str:
        """
        Generate an Executive Project Summary PDF.

        Args:
            project_id:   Project identifier
            project_data: Complete project data from Firestore

        Returns:
            Path to generated PDF file
        """
        output_path = os.path.join(tempfile.gettempdir(), f"buildora_report_{project_id}.pdf")
        doc = SimpleDocTemplate(
            output_path, 
            pagesize=A4,
            rightMargin=inch,
            leftMargin=inch,
            topMargin=inch,
            bottomMargin=inch
        )
        story = []

        # 1. Header & Title
        project = project_data.get('project', {})
        project_name = project.get('name', 'Unnamed Project')
        
        story.append(Paragraph("BUILDORA EXECUTIVE SUMMARY", self.styles['ExecutiveTitle']))
        story.append(Paragraph(
            f"<b>Project:</b> {escape(project_name.upper())} | "
            f"<b>Generated:</b> {utc_now().strftime('%B %d, %Y - %H:%M UTC')}",
            self.styles['ExecutiveSubtitle']
        ))

        # 2. Key Metrics Grid (Value, Compliance, Status)
        story.extend(self._build_key_metrics_grid(project_data))
        story.append(Spacer(1, 0.3 * inch))

        # 3. Critical Alerts
        story.extend(self._build_alerts_section(project_data))
        
        # 4. Project Details Table
        story.extend(self._build_details_table(project_data))
        story.append(Spacer(1, 0.3 * inch))

        # 5. Document Compliance Breakdown
        story.extend(self._build_compliance_breakdown(project_data))

        # Build PDF
        doc.build(story)
        return output_path

    async def generate_compliance_summary(
        self,
        project_id: str,
        compliance_data: Dict[str, Any]
    ) -> str:
        """Generate compliance-focused summary PDF."""
        # For brevity, reuse a simpler version for the specific compliance report
        output_path = os.path.join(tempfile.gettempdir(), f"compliance_summary_{project_id}.pdf")
        doc = SimpleDocTemplate(output_path, pagesize=A4)
        story = []

        story.append(Paragraph("CIDB Compliance Summary", self.styles['ExecutiveTitle']))
        score = compliance_data.get('score', 0)
        status = compliance_data.get('status', 'unknown')

        score_text = f"<b>Compliance Score:</b> {score:.1f}%<br/><b>Status:</b> {status.upper()}"
        story.append(Paragraph(score_text, self.styles['Normal']))
        story.append(Spacer(1, 0.2 * inch))

        gaps = compliance_data.get('gaps', [])
        if gaps:
            story.append(Paragraph("Missing Documents", self.styles['SectionHeader']))
            gap_data = [['#', 'Document', 'Mandatory', 'Note']]
            for idx, gap in enumerate(gaps, 1):
                gap_data.append([
                    str(idx),
                    gap.get('description_en', 'N/A'),
                    'Yes' if gap.get('mandatory') else 'No',
                    gap.get('note', '-')
                ])
            gap_table = Table(gap_data, colWidths=[0.5*inch, 3*inch, 1*inch, 2*inch])
            gap_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e293b')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.grey)
            ]))
            story.append(gap_table)

        doc.build(story)
        return output_path

    @staticmethod
    def _project_fields(project_data: Dict[str, Any]) -> Dict[str, Any]:
        """Project-level values (already merged across documents by Agent A)."""
        project = dict(project_data.get('project', {}) or {})
        # Fall back to extracted fields for anything the project record lacks
        for ext in project_data.get('extracted_fields', []) or []:
            for k, v in (ext.get('fields', {}) or {}).items():
                if v not in (None, '', [], {}, 0, 0.0) and not project.get(k):
                    project[k] = v
        return project

    @staticmethod
    def _money(value: Any, compact: bool = False) -> str:
        try:
            amount = float(str(value).replace(',', '').replace('RM', '').strip())
        except (TypeError, ValueError):
            return str(value) if value else 'N/A'
        if not amount:
            return 'N/A'
        if compact and amount >= 1_000_000:
            return f"RM {amount / 1_000_000:,.1f}M"
        return f"RM {amount:,.2f}"

    def _build_key_metrics_grid(self, project_data: Dict[str, Any]) -> list:
        """Build a 3-column grid showing key project metrics."""
        project = self._project_fields(project_data)
        compliance = project_data.get('compliance_score', {}) or {}
        score = compliance.get('score', 0) or 0
        score_color = '#16a34a' if score >= 80 else '#ca8a04' if score >= 60 else '#dc2626'

        monitoring = project.get('monitoring_results', {}) or {}
        late = len(monitoring.get('delay_alerts', []) or [])
        milestones = project.get('milestones', []) or []
        if not milestones:
            schedule, schedule_color = 'No milestones', '#64748b'
        elif late:
            schedule, schedule_color = f"{late} late", '#dc2626'
        else:
            schedule, schedule_color = 'On track', '#16a34a'

        cells = [
            [Paragraph("CONTRACT VALUE", self.styles['KeyMetricLabel']),
             Paragraph(self._money(project.get('contract_value'), compact=True), self.styles['KeyMetricValue'])],
            [Paragraph("CIDB COMPLIANCE", self.styles['KeyMetricLabel']),
             Paragraph(f"<font color='{score_color}'>{score:.0f}%</font>", self.styles['KeyMetricValue'])],
            [Paragraph("SCHEDULE", self.styles['KeyMetricLabel']),
             Paragraph(f"<font color='{schedule_color}'>{schedule}</font>", self.styles['KeyMetricValue'])],
        ]

        table = Table([cells], colWidths=[2.1*inch, 2.1*inch, 2.1*inch])
        table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f8fafc')),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#e2e8f0')),
            ('INNERGRID', (0, 0), (-1, -1), 1, colors.HexColor('#e2e8f0')),
            ('TOPPADDING', (0, 0), (-1, -1), 15),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 15),
        ]))
        return [table]

    def _build_alerts_section(self, project_data: Dict[str, Any]) -> list:
        """Highlight schedule, cost and compliance issues raised by the agents."""
        elements = []
        alerts = project_data.get('alerts', []) or []
        if alerts:
            elements.append(Paragraph("ALERTS", self.styles['SectionHeader']))
            for alert in alerts:
                msg = alert.get('message') or alert.get('impact_description') or alert.get('title') or 'Alert'
                # Helvetica has no emoji glyphs, so use a plain marker
                elements.append(Paragraph(f"<b>!</b>&nbsp;&nbsp;{escape(str(msg))}", self.styles['AlertBox']))
            elements.append(Spacer(1, 0.2 * inch))
        return elements

    _DETAIL_LABELS = [
        ('name', 'Project'), ('contractor', 'Contractor'), ('client', 'Client'),
        ('cidb_registration', 'CIDB registration'), ('cidb_grade', 'CIDB grade'),
        ('location', 'Location'), ('contract_value', 'Contract value'),
        ('start_date', 'Start date'), ('end_date', 'Completion date'),
        ('project_type', 'Project type'), ('scope', 'Scope'),
    ]

    def _build_details_table(self, project_data: Dict[str, Any]) -> list:
        """Project details, then the milestone schedule, as readable tables."""
        elements = [Paragraph("PROJECT DETAILS", self.styles['SectionHeader'])]
        project = self._project_fields(project_data)

        data = []
        for key, label in self._DETAIL_LABELS:
            value = project.get(key)
            if key == 'contract_value':
                value = self._money(value) if value else None
            if value in (None, '', 'Unknown Contractor', 'general'):
                continue
            data.append([Paragraph(f"<b>{label}</b>", self.styles['Normal']), Paragraph(escape(str(value)), self.styles['Normal'])])

        if not data:
            elements.append(Paragraph("No project details extracted yet.", self.styles['Normal']))
            return elements

        t = Table(data, colWidths=[2*inch, 4.3*inch])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#f1f5f9')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ]))
        elements.append(t)

        milestones = project.get('milestones', []) or []
        if milestones:
            elements.append(Spacer(1, 0.3 * inch))
            elements.append(Paragraph("SCHEDULE", self.styles['SectionHeader']))
            rows = [['Milestone', 'Planned', 'Actual', 'Status']]
            for m in sorted(milestones, key=lambda m: str(m.get('planned_end_date') or '')):
                rows.append([
                    Paragraph(escape(str(m.get('name', ''))), self.styles['Normal']),
                    m.get('planned_end_date') or '-',
                    m.get('actual_end_date') or '-',
                    str(m.get('status', '')).replace('_', ' ').capitalize(),
                ])
            mt = Table(rows, colWidths=[2.9*inch, 1.15*inch, 1.15*inch, 1.1*inch])
            mt.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e293b')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
                ('TOPPADDING', (0, 0), (-1, -1), 6),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ]))
            elements.append(mt)
        return elements

    def _build_compliance_breakdown(self, project_data: Dict[str, Any]) -> list:
        """Every missing checklist document, mandatory ones first."""
        elements = []
        compliance = project_data.get('compliance_score', {}) or {}
        gaps = sorted(compliance.get('gaps', []) or [], key=lambda g: not g.get('mandatory'))
        if not gaps:
            return elements

        elements.append(Paragraph(f"MISSING COMPLIANCE DOCUMENTS ({len(gaps)})", self.styles['SectionHeader']))
        data = [['Document', 'Mandatory', 'Impact']]
        for gap in gaps:
            data.append([
                Paragraph(escape(gap.get('description_en', 'Unknown')), self.styles['Normal']),
                'Yes' if gap.get('mandatory') else 'If applicable',
                'High' if gap.get('mandatory') else 'Low'
            ])
        t = Table(data, colWidths=[3.5*inch, 1.4*inch, 1.4*inch], repeatRows=1)
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e293b')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ]))
        elements.append(t)
        return elements
