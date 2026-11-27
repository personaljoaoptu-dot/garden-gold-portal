import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCompetenceLabel } from './dateUtils';

interface ExportDataRow {
  personal_name: string;
  personal_cref: string;
  personal_phone?: string;
  student_count: number;
  status: string;
  confirmed_at: string;
  students_list: string;
}

/**
 * Exporta dados de personais e alunos para planilha Excel (.xlsx)
 */
export function exportToExcel(
  rows: ExportDataRow[],
  competence: string,
  academyName = 'Garden Gold Academia'
) {
  const compLabel = formatCompetenceLabel(competence);

  const formattedRows = rows.map((r, idx) => ({
    '#': idx + 1,
    'Personal Trainer': r.personal_name,
    'CREF': r.personal_cref,
    'Contato / WhatsApp': r.personal_phone || '-',
    'Qtd Alunos': r.student_count,
    'Status Cadastro': r.status === 'confirmed' ? 'Concluído' : 'Pendente',
    'Data Confirmação': r.confirmed_at,
    'Relação de Alunos': r.students_list
  }));

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);

  worksheet['!cols'] = [
    { wch: 5 },
    { wch: 30 },
    { wch: 16 },
    { wch: 20 },
    { wch: 12 },
    { wch: 16 },
    { wch: 20 },
    { wch: 60 }
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `Competência ${competence}`);

  const filename = `GardenGold_Relatorio_${competence}_${Date.now()}.xlsx`;
  XLSX.writeFile(workbook, filename);
}

/**
 * Exporta relatório profissional em PDF com identidade Garden Gold
 */
export function exportToPDF(
  rows: ExportDataRow[],
  competence: string,
  summary: { totalPersonals: number; totalStudents: number; confirmedCount: number; pendingCount: number },
  academyName = 'Garden Gold Academia'
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const compLabel = formatCompetenceLabel(competence);

  // Cabeçalho institucional Garden Gold
  doc.setFillColor(26, 28, 32); // #1A1C20 (Garden Dark)
  doc.rect(0, 0, 210, 36, 'F');

  // Barra de destaque dourada
  doc.setFillColor(212, 175, 55); // #D4AF37 (Garden Gold)
  doc.rect(0, 36, 210, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(academyName.toUpperCase(), 14, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(212, 175, 55);
  doc.text(`RELATÓRIO MENSAL DE PERSONAL TRAINERS - ${compLabel.toUpperCase()}`, 14, 25);

  doc.setFontSize(9);
  doc.setTextColor(180, 185, 195);
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 31);

  // Bloco de Indicadores / Resumo
  doc.setFontSize(10);
  doc.setTextColor(40, 40, 40);
  doc.setFont('helvetica', 'bold');
  doc.text('RESUMO GERAL DA COMPETÊNCIA:', 14, 46);

  const statsY = 51;
  // Box 1
  doc.setFillColor(248, 249, 250);
  doc.roundedRect(14, statsY, 42, 18, 2, 2, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('TOTAL PERSONAIS', 18, statsY + 6);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(26, 28, 32);
  doc.text(`${summary.totalPersonals}`, 18, statsY + 14);

  // Box 2
  doc.setFillColor(248, 249, 250);
  doc.roundedRect(60, statsY, 42, 18, 2, 2, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('TOTAL DE ALUNOS', 64, statsY + 6);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(212, 175, 55);
  doc.text(`${summary.totalStudents}`, 64, statsY + 14);

  // Box 3
  doc.setFillColor(248, 249, 250);
  doc.roundedRect(106, statsY, 44, 18, 2, 2, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('CONFIRMADOS', 110, statsY + 6);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(34, 197, 94);
  doc.text(`${summary.confirmedCount}`, 110, statsY + 14);

  // Box 4
  doc.setFillColor(248, 249, 250);
  doc.roundedRect(154, statsY, 42, 18, 2, 2, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('PENDENTES', 158, statsY + 6);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(239, 68, 68);
  doc.text(`${summary.pendingCount}`, 158, statsY + 14);

  // Tabela com jsPDF AutoTable
  const tableData = rows.map((r, i) => [
    (i + 1).toString(),
    r.personal_name,
    r.personal_cref,
    r.personal_phone || '-',
    r.student_count.toString(),
    r.status === 'confirmed' ? 'Concluído' : 'Pendente',
    r.confirmed_at,
    r.students_list || 'Nenhum aluno registrado'
  ]);

  autoTable(doc, {
    startY: 76,
    head: [['#', 'Personal Trainer', 'CREF', 'Contato', 'Alunos', 'Status', 'Confirmação', 'Alunos Declarados']],
    body: tableData,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [30, 30, 30]
    },
    headStyles: {
      fillColor: [26, 28, 32],
      textColor: [212, 175, 55],
      fontStyle: 'bold'
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 38 },
      2: { cellWidth: 24 },
      3: { cellWidth: 24 },
      4: { cellWidth: 14, halign: 'center' },
      5: { cellWidth: 20, halign: 'center' },
      6: { cellWidth: 22, halign: 'center' },
      7: { cellWidth: 'auto' }
    },
    alternateRowStyles: {
      fillColor: [250, 251, 252]
    }
  });

  const filename = `GardenGold_Relatorio_${competence}_${Date.now()}.pdf`;
  doc.save(filename);
}
