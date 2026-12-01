import React, { useState, useRef } from 'react';
import {
  extractVoucherCodesFromText,
  extractVoucherCodesFromSpreadsheet,
  mergeUniqueVoucherCodes
} from '../../utils/benefitsUtils';
import {
  Ticket,
  Upload,
  Plus,
  X,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  FileSpreadsheet
} from 'lucide-react';

interface EvoVoucherPoolManagerProps {
  codes: string[];
  distributedCount: number;
  alreadyUsedCodes: Set<string>;
  onChangeCodes: (nextCodes: string[]) => Promise<void> | void;
  accent?: 'emerald' | 'amber';
}

export const EvoVoucherPoolManager: React.FC<EvoVoucherPoolManagerProps> = ({
  codes,
  distributedCount,
  alreadyUsedCodes,
  onChangeCodes,
  accent = 'amber'
}) => {
  const [showImport, setShowImport] = useState(false);
  const [showCodes, setShowCodes] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const availableCodes = codes.filter(c => !alreadyUsedCodes.has(c.trim().toUpperCase()));

  const applyImported = async (incoming: string[]) => {
    if (incoming.length === 0) {
      setFeedback({
        type: 'warning',
        text: 'Nenhum código válido foi encontrado. Verifique o texto ou o arquivo importado.'
      });
      return;
    }

    const { merged, addedCount, skippedDuplicates, skippedUsed } = mergeUniqueVoucherCodes(
      availableCodes,
      incoming,
      alreadyUsedCodes
    );

    if (addedCount > 0) {
      await onChangeCodes(merged);
      const extras: string[] = [];
      if (skippedDuplicates > 0) extras.push(`${skippedDuplicates} duplicado(s)`);
      if (skippedUsed > 0) extras.push(`${skippedUsed} já resgatado(s)`);
      const extraMsg = extras.length > 0 ? ` (${extras.join(', ')} ignorado(s))` : '';
      setFeedback({
        type: 'success',
        text: `${addedCount} voucher(s) EVO importado(s) e salvo(s) no estoque!${extraMsg}`
      });
      setPasteText('');
    } else {
      setFeedback({
        type: 'warning',
        text: 'Todos os códigos informados já estavam no estoque ou já foram distribuídos anteriormente.'
      });
    }
  };

  const handlePasteImport = async () => {
    const extracted = extractVoucherCodesFromText(pasteText);
    await applyImported(extracted);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const buf = await file.arrayBuffer();
        const extracted = extractVoucherCodesFromSpreadsheet(buf);
        await applyImported(extracted);
      } else {
        const text = await file.text();
        const extracted = extractVoucherCodesFromText(text);
        await applyImported(extracted);
      }
    } catch (err) {
      console.error('Erro ao ler arquivo EVO:', err);
      setFeedback({
        type: 'warning',
        text: 'Não foi possível ler este arquivo. Tente exportar como .xlsx, .csv ou .txt da EVO.'
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveSingle = async (codeToRemove: string) => {
    const next = availableCodes.filter(c => c !== codeToRemove);
    await onChangeCodes(next);
  };

  const handleClearAll = async () => {
    if (!window.confirm(`Remover todos os ${availableCodes.length} códigos disponíveis deste benefício?`)) return;
    await onChangeCodes([]);
    setShowCodes(false);
  };

  const borderClass = accent === 'emerald' ? 'border-emerald-200/90 bg-white/90' : 'border-amber-200/90 bg-white';

  return (
    <div className={`p-3 rounded-xl border ${borderClass} space-y-2.5`}>
      {/* Linha Principal do Estoque EVO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-gray-800">
            <Ticket className="w-3.5 h-3.5 text-amber-600" />
            <span>Estoque de Vouchers EVO:</span>
          </span>

          {availableCodes.length > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-black">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>{availableCodes.length} disponível(is)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">
              <AlertTriangle className="w-3 h-3 text-amber-700" />
              <span>0 disponíveis — importe códigos da EVO</span>
            </span>
          )}

          {distributedCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200 text-[10px] font-bold">
              {distributedCount} distribuído(s)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {availableCodes.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCodes(prev => !prev)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
            >
              {showCodes ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              <span>{showCodes ? 'Ocultar' : `Ver (${availableCodes.length})`}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowImport(prev => !prev);
              setFeedback(null);
            }}
            className="px-2.5 py-1 rounded-lg bg-garden-dark hover:bg-garden-black text-gold-400 text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            <span>{showImport ? 'Fechar Importação' : 'Importar da EVO'}</span>
          </button>
        </div>
      </div>

      {/* Feedback de Importação */}
      {feedback && (
        <div
          className={`p-2.5 rounded-lg text-[11px] font-bold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border border-amber-200 text-amber-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Painel de Importação (Arquivo Excel/CSV/TXT ou Colar Lista) */}
      {showImport && (
        <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-3 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-gray-200">
            <div>
              <p className="text-xs font-extrabold text-gray-800">
                Importar Vouchers Gerados na EVO
              </p>
              <p className="text-[11px] text-gray-500">
                Envie a planilha/CSV exportada pela EVO ou cole os códigos diretamente abaixo (1 por linha).
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                onChange={handleFileImport}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Subir Excel / CSV / TXT</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-gray-600">
              Ou cole a lista de códigos da EVO (um por linha ou separados por vírgula):
            </label>
            <textarea
              rows={3}
              value={pasteText}
              onChange={e => setPasteText(e.target.value)}
              placeholder={'EVO-BIO-9012\nEVO-BIO-9013\nEVO-BIO-9014'}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-white font-mono text-xs text-gray-800 outline-none focus:ring-2 focus:ring-gold-500"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handlePasteImport}
                disabled={!pasteText.trim()}
                className="px-4 py-1.5 rounded-lg gold-gradient text-garden-black text-xs font-extrabold inline-flex items-center gap-1.5 shadow-gold-sm hover:brightness-105 transition cursor-pointer disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>Adicionar Códigos ao Estoque</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lista de Códigos Disponíveis */}
      {showCodes && availableCodes.length > 0 && (
        <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 space-y-2 animate-in fade-in">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Próximos códigos da fila ({availableCodes.length}):
            </span>
            <button
              type="button"
              onClick={handleClearAll}
              className="text-[10px] font-bold text-rose-600 hover:text-rose-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Limpar estoque</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
            {availableCodes.map(code => (
              <span
                key={code}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-gray-200 font-mono text-[11px] font-bold text-gray-800"
              >
                <span>{code}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveSingle(code)}
                  title="Remover este código"
                  className="text-gray-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
