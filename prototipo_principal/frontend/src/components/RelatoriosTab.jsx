import React from 'react';
import { apiRequest } from '../api/client';
import { exportToExcel } from '../utils/exportExcel';
import { formatMoney } from '../utils/format';
import { mapOrdersToExcelRows, orderExcelHeaders } from '../utils/orderExcelRows';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';

async function getReportData(tipo) {
  if (tipo === 'os') {
    const [osList, clients] = await Promise.all([
      apiRequest('/os'),
      apiRequest('/clientes')
    ]);
    return {
      titulo: 'Relatório Analítico de Ordens de Serviço',
      sheetName: 'Ordens de Serviço',
      headers: ['Nº OS', 'Cliente', 'Equipamento', 'Status', 'Valor (R$)', 'Abertura'],
      currencyColumns: [4],
      excelHeaders: orderExcelHeaders,
      excelRows: mapOrdersToExcelRows(osList, clients),
      rows: osList.map(os => [
        `000${os.numero_os}`,
        os.cliente?.nome_completo || os.cliente_nome || 'N/A',
        `${os.marca || ''} ${os.modelo || ''}`.trim(),
        os.status,
        Number(os.valor_liquido || 0),
        os.data_abertura || ''
      ])
    };
  }

  if (tipo === 'estoque') {
    const pecas = await apiRequest('/pecas');
    return {
      titulo: 'Relatório de Posição de Estoque e Peças',
      sheetName: 'Estoque e Peças',
      headers: ['ID', 'Peça', 'Categoria', 'Qtd. Estoque', 'Custo (R$)'],
      currencyColumns: [4],
      excelHeaders: [
        'ID Peça', 'Nome da peça', 'Categoria', 'Fornecedor', 'Custo atual (R$)',
        'Preço de venda (R$)', 'Estoque disponível', 'Saldo físico', 'Saldo reservado',
        'Estoque mínimo'
      ],
      excelRows: pecas.map(peca => [
        peca.id_peca,
        peca.nome_peca,
        peca.categoria || '',
        peca.fornecedor_nome || '',
        Number(peca.preco_custo_atual || 0),
        Number(peca.preco_venda || 0),
        Number(peca.quantidade_estoque || 0),
        Number(peca.saldo_fisico || 0),
        Number(peca.saldo_reservado || 0),
        Number(peca.estoque_minimo || 0)
      ]),
      rows: pecas.map(peca => [
        peca.id_peca,
        peca.nome_peca,
        peca.categoria || '',
        Number(peca.quantidade_estoque || 0),
        Number(peca.preco_custo_atual || 0)
      ])
    };
  }

  if (tipo === 'tecnicos') {
    const [tecnicos, osList] = await Promise.all([
      apiRequest('/tecnicos/opcoes'),
      apiRequest('/os')
    ]);
    const produtividade = new Map();
    osList.forEach(os => {
      if (!os.id_tecnico_responsavel) return;
      const id = String(os.id_tecnico_responsavel);
      const contagem = produtividade.get(id) || { atribuidas: 0, concluidas: 0 };
      contagem.atribuidas += 1;
      if (os.status === 'Concluída') contagem.concluidas += 1;
      produtividade.set(id, contagem);
    });

    return {
      titulo: 'Relatório de Produtividade dos Técnicos',
      sheetName: 'Produtividade',
      headers: ['ID Técnico', 'Nome', 'OS Atribuídas', 'OS Concluídas'],
      currencyColumns: [],
      rows: tecnicos.map(tecnico => {
        const contagem = produtividade.get(String(tecnico.id)) || { atribuidas: 0, concluidas: 0 };
        return [tecnico.id, tecnico.nome, contagem.atribuidas, contagem.concluidas];
      })
    };
  }

  throw new Error('Tipo de relatório inválido.');
}

function formatPdfValue(value, columnIndex, currencyColumns) {
  if (value === null || value === undefined) return '';
  if (currencyColumns.includes(columnIndex)) {
    return `R$ ${formatMoney(value).replace('.', ',')}`;
  }
  return String(value);
}

export function RelatoriosTab({ showToast }) {
  const gerarRelatorioPDF = async (tipo) => {
    try {
      const report = await getReportData(tipo);
      const dataAtual = new Date().toLocaleDateString('pt-BR');
      const doc = new jsPDF();

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 107, 0);
      doc.setFontSize(16);
      doc.text('N Neural', 14, 20);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(50, 50, 50);
      doc.setFontSize(10);
      doc.text(`Relatório Gerado em: ${dataAtual}`, 14, 28);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(report.titulo, 14, 38);

      autoTable(doc, {
        startY: 42,
        head: [report.headers],
        body: report.rows.map(row => row.map((value, index) => (
          formatPdfValue(value, index, report.currencyColumns)
        ))),
        theme: 'grid',
        headStyles: { fillColor: [255, 107, 0], textColor: 255 },
        styles: { fontSize: 9 }
      });

      doc.save(`NNeural_Relatorio_${tipo}_${dataAtual.replace(/\//g, '-')}.pdf`);
      showToast(`Relatório de ${tipo.toUpperCase()} exportado com sucesso!`);
    } catch (err) {
      showToast(`Erro ao gerar relatório: ${err.message}`, 'error');
    }
  };

  const gerarRelatorioExcel = async (tipo) => {
    try {
      const report = await getReportData(tipo);
      const dataAtual = new Date().toISOString().slice(0, 10);
      exportToExcel({
        fileName: `NNeural_Relatorio_${tipo}_${dataAtual}.xlsx`,
        sheetName: report.sheetName,
        headers: report.excelHeaders || report.headers,
        rows: report.excelRows || report.rows
      });
      showToast(`Relatório de ${tipo.toUpperCase()} exportado para Excel!`);
    } catch (err) {
      showToast(`Erro ao gerar relatório Excel: ${err.message}`, 'error');
    }
  };

  return (
    <div className="rounded-2xl border-2 border-orange-100 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-xl font-black uppercase text-orange-600">Relatórios do Sistema</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
          <h3 className="mb-1 text-sm font-bold text-slate-800">Relatório de OS por Período</h3>
          <p className="mb-3 text-xs text-slate-500">Exporte as ordens de serviço e seus valores.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => gerarRelatorioPDF('os')} className="btn-dorfic flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-pdf" aria-hidden="true"></i> Gerar PDF
            </button>
            <button type="button" onClick={() => gerarRelatorioExcel('os')} className="btn-dorfic-secondary flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-excel text-emerald-700" aria-hidden="true"></i> Gerar Excel
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
          <h3 className="mb-1 text-sm font-bold text-slate-800">Relatório de Giro de Estoque</h3>
          <p className="mb-3 text-xs text-slate-500">Consulte saldos e custos das peças cadastradas.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => gerarRelatorioPDF('estoque')} className="btn-dorfic flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-pdf" aria-hidden="true"></i> Gerar PDF
            </button>
            <button type="button" onClick={() => gerarRelatorioExcel('estoque')} className="btn-dorfic-secondary flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-excel text-emerald-700" aria-hidden="true"></i> Gerar Excel
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
          <h3 className="mb-1 text-sm font-bold text-slate-800">Produtividade de Técnicos</h3>
          <p className="mb-3 text-xs text-slate-500">Veja as OS atribuídas e concluídas por técnico.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => gerarRelatorioPDF('tecnicos')} className="btn-dorfic flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-pdf" aria-hidden="true"></i> Gerar PDF
            </button>
            <button type="button" onClick={() => gerarRelatorioExcel('tecnicos')} className="btn-dorfic-secondary flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-excel text-emerald-700" aria-hidden="true"></i> Gerar Excel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
