import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { formatCompetenceLabel } from '../../utils/dateUtils';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { Badge } from '../common/Badge';
import {
  FileSpreadsheet,
  FileDown,
  Search
} from 'lucide-react';

export const ReportsView: React.FC = () => {
  const { settings, getAllStudentsForExport } = useData();
  const [selectedComp, setSelectedComp] = useState<string>(settings.active_competence);
  const [searchTerm, setSearchTerm] = useState('');

  const reportRows = getAllStudentsForExport(selectedComp);

  const totalPersonals = reportRows.length;
  const confirmedCount = reportRows.filter(r => r.status === 'confirmed').length;
  const pendingCount = totalPersonals - confirmedCount;
  const totalStudents = reportRows.reduce((sum, r) => sum + r.student_count, 0);

  const filteredRows = reportRows.filter(r =>
    r.personal_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.personal_cref.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.students_list.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExportExcel = () => {
    exportToExcel(reportRows, selectedComp, settings.academy_name);
  };

  const handleExportPDF = () => {
    exportToPDF(
      reportRows,
      selectedComp,
      { totalPersonals, totalStudents, confirmedCount, pendingCount },
      settings.academy_name
    );
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-garden-dark">Relatórios Oficiais</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Emissão de relatórios mensais consolidados de Personal Trainers e alunos atendidos na Garden Gold.
          </p>
        </div>

        {/* Botões de Ação de Exportação */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExportExcel}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Exportar Excel (.xlsx)</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="px-4 py-2.5 rounded-xl gold-gradient text-garden-black text-xs font-extrabold flex items-center gap-2 shadow-gold-sm hover:brightness-105 transition cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>Exportar Relatório PDF</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Seleção de Competência */}
      <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-card grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-4">
          <label className="block text-xs font-bold text-gray-700 mb-1">
            Selecione a Competência Mensal:
          </label>
          <div className="relative">
            <select
              value={selectedComp}
              onChange={e => setSelectedComp(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm font-bold text-garden-dark bg-white outline-none focus:ring-2 focus:ring-gold-500"
            >
              <option value="2026-11">Novembro de 2026 (Mês Atual)</option>
              <option value="2026-10">Outubro de 2026</option>
              <option value="2026-09">Setembro de 2026</option>
              <option value="2026-08">Agosto de 2026</option>
            </select>
          </div>
        </div>

        <div className="md:col-span-8 flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Filtrar na visualização prévia:
            </label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por personal, CREF ou aluno..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Mini Resumo de Totais da Competência Selecionada - Exatamente 4 caixas limpas */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-gray-100 shadow-card">
          <span className="text-[11px] font-bold text-gray-400 uppercase">Personais</span>
          <p className="text-xl font-black text-gray-900 mt-0.5">{totalPersonals}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-gray-100 shadow-card">
          <span className="text-[11px] font-bold text-gray-400 uppercase">Alunos Vinculados</span>
          <p className="text-xl font-black text-gold-600 mt-0.5">{totalStudents}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-gray-100 shadow-card">
          <span className="text-[11px] font-bold text-gray-400 uppercase">Confirmados</span>
          <p className="text-xl font-black text-emerald-600 mt-0.5">{confirmedCount}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-gray-100 shadow-card">
          <span className="text-[11px] font-bold text-gray-400 uppercase">Pendentes</span>
          <p className="text-xl font-black text-amber-600 mt-0.5">{pendingCount}</p>
        </div>
      </div>

      {/* Pré-visualização da Tabela para Impressão e Auditoria */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-card overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-garden-dark">
            Pré-visualização do Relatório Oficial ({formatCompetenceLabel(selectedComp)})
          </h3>
          <span className="text-xs text-gray-400">
            {filteredRows.length} registro(s) exibidos
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-gray-50 text-gray-600 uppercase tracking-wider text-[11px] font-bold border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Personal Trainer</th>
                <th className="py-3 px-4">CREF</th>
                <th className="py-3 px-4">Contato</th>
                <th className="py-3 px-4 text-center">Alunos</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Confirmação</th>
                <th className="py-3 px-4">Relação de Alunos Atendidos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-medium text-gray-800">
              {filteredRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-gold-50/20 transition-colors">
                  <td className="py-3 px-4 text-gray-400 font-bold">{idx + 1}</td>
                  <td className="py-3 px-4 font-bold text-gray-900">{row.personal_name}</td>
                  <td className="py-3 px-4 font-bold text-gold-700">{row.personal_cref}</td>
                  <td className="py-3 px-4 text-gray-500">{row.personal_phone || '-'}</td>
                  <td className="py-3 px-4 text-center font-bold text-gray-900">{row.student_count}</td>
                  <td className="py-3 px-4 text-center">
                    <Badge
                      status={row.status === 'confirmed' ? 'confirmed' : 'pending'}
                      label={row.status === 'confirmed' ? 'Confirmado' : 'Pendente'}
                    />
                  </td>
                  <td className="py-3 px-4 text-xs text-gray-500">{row.confirmed_at}</td>
                  <td className="py-3 px-4 text-xs text-gray-600 max-w-xs truncate">
                    {row.students_list || <span className="text-gray-300 italic">Nenhum aluno informado</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
