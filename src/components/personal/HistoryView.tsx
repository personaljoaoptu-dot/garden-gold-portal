import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { formatCompetenceLabel, formatDateTime } from '../../utils/dateUtils';
import { MonthlyRegistration } from '../../types';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { History, Eye, Calendar, Users, FileCheck, CheckCircle2 } from 'lucide-react';

export const HistoryView: React.FC = () => {
  const { user } = useAuth();
  const { getHistoricalRegistrations, getRegistrationStudents } = useData();
  const history = getHistoricalRegistrations();

  const [selectedReg, setSelectedReg] = useState<MonthlyRegistration | null>(null);

  const viewDetails = (reg: MonthlyRegistration) => {
    setSelectedReg(reg);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-garden-dark">Histórico de Competências</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Consulte todas as suas relações mensais enviadas anteriormente para a Garden Gold Academia.
          </p>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gray-100 text-xs font-bold text-gray-700">
          <History className="w-4 h-4 text-gold-600" />
          <span>{history.length} Competência(s) Registrada(s)</span>
        </div>
      </div>

      {/* Lista de Meses Anteriores */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-card overflow-hidden">
        {history.length === 0 ? (
          <div className="text-center py-12 px-4">
            <History className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-base font-bold text-gray-700">Nenhum histórico disponível</p>
            <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
              Assim que você realizar a confirmação mensal de uma competência, o comprovante completo será armazenado aqui.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50/70 border-b border-gray-100 text-gray-500 uppercase tracking-wider text-[11px] font-bold">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">Competência</th>
                  <th className="py-3.5 px-4 text-center">Alunos Declarados</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 hidden sm:table-cell">Data de Confirmação</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Comprovante</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium text-gray-800">
                {history.map(reg => (
                  <tr key={reg.id} className="hover:bg-gold-50/30 transition-colors">
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-gold-600 shrink-0" />
                        <span className="font-bold text-gray-900">
                          {formatCompetenceLabel(reg.reference_month)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 font-bold text-gray-900 bg-gray-50 px-2.5 py-1 rounded-full border border-gray-200">
                        <Users className="w-3.5 h-3.5 text-gold-600" />
                        {reg.student_count}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Badge status="confirmed" label="Concluído" />
                    </td>
                    <td className="py-3.5 px-4 hidden sm:table-cell text-gray-500 text-xs">
                      {formatDateTime(reg.confirmed_at)}
                    </td>
                    <td className="py-3.5 px-4 sm:px-6 text-right">
                      <button
                        onClick={() => viewDetails(reg)}
                        className="px-3 py-1.5 rounded-xl bg-gold-50 hover:bg-gold-100 text-gold-800 text-xs font-bold inline-flex items-center gap-1.5 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver Relação</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalhes da Competência Histórica (Imutável) */}
      <Modal
        isOpen={Boolean(selectedReg)}
        onClose={() => setSelectedReg(null)}
        title={selectedReg ? `Detalhes: ${formatCompetenceLabel(selectedReg.reference_month)}` : 'Comprovante'}
        maxWidth="lg"
      >
        {selectedReg && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-gray-400 block font-semibold">Personal Trainer</span>
                <span className="font-bold text-gray-900">{user?.full_name}</span>
                <span className="block text-gold-600 font-semibold">CREF: {user?.cref}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-semibold">Data da Confirmação</span>
                <span className="font-bold text-gray-900">{formatDateTime(selectedReg.confirmed_at)}</span>
                <span className="block text-emerald-600 font-semibold">Status: Concluído e Arquivado</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-2 flex items-center gap-1.5">
                <FileCheck className="w-4 h-4 text-gold-600" />
                <span>Alunos Vinculados Nesta Competência ({selectedReg.student_count}):</span>
              </h4>

              <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 max-h-60 overflow-y-auto">
                {getRegistrationStudents(selectedReg.id).map((item, idx) => (
                  <div key={item.id} className="p-3 flex items-center justify-between text-xs">
                    <span className="font-medium text-gray-800">
                      {idx + 1}. {item.student_name_snapshot}
                    </span>
                    <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px] font-semibold">
                      Preservado no Histórico
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {selectedReg.notes && (
              <div className="p-3 rounded-xl bg-gray-50 text-xs text-gray-700 border border-gray-100">
                <span className="font-bold block mb-0.5">Observações registradas:</span>
                <p>{selectedReg.notes}</p>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedReg(null)}
                className="px-5 py-2 rounded-xl gold-gradient text-garden-black text-xs font-bold"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
