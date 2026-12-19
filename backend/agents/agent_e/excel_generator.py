"""
Excel Report Generator
======================
Generates XLSX cost tracker and project reports using openpyxl.

Reports include:
  - Cost breakdown and variance analysis
  - Timeline tracking
  - Budget vs actual comparison
  - Milestone tracking
"""

from typing import Dict, Any, List
from datetime import datetime
import os
import tempfile
from backend.core.clock import utc_now
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter


class ExcelGenerator:
    """XLSX report generator using openpyxl."""

    def __init__(self):
        self.header_fill = PatternFill(start_color="1a73e8", end_color="1a73e8", fill_type="solid")
        self.header_font = Font(bold=True, color="FFFFFF", size=12)
        self.border = Border(
            left=Side(style='thin'),
            right=Side(style='thin'),
            top=Side(style='thin'),
            bottom=Side(style='thin')
        )

    async def generate_cost_tracker(
        self,
        project_id: str,
        project_data: Dict[str, Any]
    ) -> str:
        """
        Generate XLSX cost tracker with budget breakdown.

        Args:
            project_id:   Project identifier
            project_data: Complete project data from Firestore

        Returns:
            Path to generated XLSX file
        """
        output_path = os.path.join(tempfile.gettempdir(), f"cost_tracker_{project_id}.xlsx")
        wb = Workbook()

        # Remove default sheet
        wb.remove(wb.active)

        # Create sheets
        self._create_summary_sheet(wb, project_data)
        self._create_cost_breakdown_sheet(wb, project_data)
        self._create_timeline_sheet(wb, project_data)

        # Save workbook
        wb.save(output_path)
        return output_path

    def _create_summary_sheet(self, wb: Workbook, project_data: Dict[str, Any]):
        """Create project summary sheet."""
        ws = wb.create_sheet("Summary", 0)

        # Title
        ws['A1'] = "Buildora Cost Tracker"
        ws['A1'].font = Font(bold=True, size=16, color="1a73e8")
        ws.merge_cells('A1:D1')

        # Project info
        project = project_data.get('project', {})
        ws['A3'] = "Project Information"
        ws['A3'].font = self.header_font
        ws['A3'].fill = self.header_fill

        info_data = [
            ['Project ID', project.get('id', 'N/A')],
            ['Project Name', project.get('name', 'N/A')],
            ['Status', project.get('status', 'N/A')],
            ['Generated', utc_now().strftime('%Y-%m-%d %H:%M UTC')],
        ]

        row = 4
        for label, value in info_data:
            ws[f'A{row}'] = label
            ws[f'B{row}'] = value
            ws[f'A{row}'].font = Font(bold=True)
            row += 1

        # Compliance summary
        ws[f'A{row + 1}'] = "Compliance Summary"
        ws[f'A{row + 1}'].font = self.header_font
        ws[f'A{row + 1}'].fill = self.header_fill

        compliance = project_data.get('compliance_score', {})
        compliance_data = [
            ['Compliance Score', f"{compliance.get('score', 0):.1f}%"],
            ['Status', compliance.get('status', 'unknown').upper()],
            ['Missing Documents', len(compliance.get('gaps', []))],
        ]

        row += 2
        for label, value in compliance_data:
            ws[f'A{row}'] = label
            ws[f'B{row}'] = value
            ws[f'A{row}'].font = Font(bold=True)
            row += 1

        # Auto-adjust column widths
        ws.column_dimensions['A'].width = 25
        ws.column_dimensions['B'].width = 40

    @staticmethod
    def _project(project_data: Dict[str, Any]) -> Dict[str, Any]:
        return project_data.get('project', {}) or {}

    @staticmethod
    def _amount(value: Any) -> float:
        try:
            return float(str(value).replace(',', '').replace('RM', '').strip())
        except (TypeError, ValueError):
            return 0.0

    def _header_row(self, ws, headers):
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.font = self.header_font
            cell.fill = self.header_fill
            cell.alignment = Alignment(horizontal='center')
            cell.border = self.border

    def _cost_rows(self, project: Dict[str, Any]):
        """Real budget vs spend: per milestone, else per budget category, else contract total."""
        rows = []
        for m in project.get('milestones', []) or []:
            budget, spent = self._amount(m.get('budget_allocated')), self._amount(m.get('budget_spent'))
            if budget or spent:
                rows.append((m.get('name', 'Milestone'), budget, spent if spent else None))
        if rows:
            return rows
        baseline = project.get('baseline_budget') or {}
        actual = project.get('actual_costs') or {}
        if isinstance(baseline, dict) and baseline:
            return [(k, self._amount(v), self._amount(actual[k]) if k in actual else None) for k, v in baseline.items()]
        contract = self._amount(project.get('contract_value'))
        return [('Contract value (no breakdown in documents)', contract, None)] if contract else []

    def _create_cost_breakdown_sheet(self, wb: Workbook, project_data: Dict[str, Any]):
        """Budget vs actual spend from the project's own data (never sample figures)."""
        ws = wb.create_sheet("Cost Breakdown")
        self._header_row(ws, ['Item', 'Budgeted (RM)', 'Actual (RM)', 'Variance (RM)', 'Variance (%)'])

        rows = self._cost_rows(self._project(project_data))
        r = 2
        for name, budget, spent in rows:
            variance = (spent - budget) if spent is not None else None
            pct = (variance / budget) if (variance is not None and budget) else None
            values = [name, budget or None, spent, variance, pct]
            for col, value in enumerate(values, 1):
                cell = ws.cell(row=r, column=col, value=value)
                cell.border = self.border
                if col in (2, 3, 4):
                    cell.number_format = '#,##0.00'
                    cell.alignment = Alignment(horizontal='right')
                elif col == 5:
                    cell.number_format = '0.00%'  # value is a fraction, e.g. 0.05 = 5%
                    cell.alignment = Alignment(horizontal='right')
                    if isinstance(value, float):
                        cell.font = Font(color="B91C1C" if value > 0 else "15803D")
            r += 1

        if not rows:
            ws.cell(row=2, column=1, value="No budget or contract value found in the uploaded documents.")
        elif all(spent is None for _, _, spent in rows):
            ws.cell(row=r + 1, column=1,
                    value="No spend recorded yet. Log spend per milestone in Buildora to track variance.").font = Font(italic=True)
        elif len(rows) > 1:
            ws[f'A{r}'] = 'TOTAL'
            ws[f'B{r}'] = f'=SUM(B2:B{r-1})'
            ws[f'C{r}'] = f'=SUM(C2:C{r-1})'
            ws[f'D{r}'] = f'=SUM(D2:D{r-1})'
            ws[f'E{r}'] = f'=IF(B{r}=0,"",D{r}/B{r})'
            for col in range(1, 6):
                cell = ws.cell(row=r, column=col)
                cell.font = Font(bold=True)
                cell.fill = PatternFill(start_color="E0E0E0", end_color="E0E0E0", fill_type="solid")
                cell.border = self.border
                if col in (2, 3, 4):
                    cell.number_format = '#,##0.00'
                elif col == 5:
                    cell.number_format = '0.00%'

        ws.column_dimensions['A'].width = 42
        for col in range(2, 6):
            ws.column_dimensions[get_column_letter(col)].width = 18

    def _create_timeline_sheet(self, wb: Workbook, project_data: Dict[str, Any]):
        """The project's real milestones with delay in days."""
        ws = wb.create_sheet("Timeline")
        self._header_row(ws, ['Milestone', 'Planned Date', 'Actual Date', 'Status', 'Delay (Days)'])

        def parse(d):
            try:
                return datetime.strptime(str(d)[:10], '%Y-%m-%d')
            except (TypeError, ValueError):
                return None

        today = utc_now()
        milestones = sorted(self._project(project_data).get('milestones', []) or [],
                            key=lambda m: str(m.get('planned_end_date') or ''))
        if not milestones:
            ws.cell(row=2, column=1, value="No milestones yet. Upload a schedule or add milestones in Buildora.")

        for r, m in enumerate(milestones, start=2):
            planned, actual = parse(m.get('planned_end_date')), parse(m.get('actual_end_date'))
            status = str(m.get('status', '')).replace('_', ' ').capitalize()
            if planned and actual:
                delay = max(0, (actual - planned).days)
            elif planned and m.get('status') != 'completed':
                delay = max(0, (today - planned).days)
            else:
                delay = 0
            values = [m.get('name', ''), m.get('planned_end_date') or '', m.get('actual_end_date') or '', status, delay]
            for col, value in enumerate(values, 1):
                cell = ws.cell(row=r, column=col, value=value)
                cell.border = self.border
                if col in (2, 3, 5):
                    cell.alignment = Alignment(horizontal='center')
                if col == 5 and delay > 0:
                    cell.font = Font(color="B91C1C")

        ws.column_dimensions['A'].width = 42
        for col in 'BCDE':
            ws.column_dimensions[col].width = 15
