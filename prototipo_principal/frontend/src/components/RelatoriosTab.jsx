import React, { useState } from 'react';
import { apiRequest } from '../api/client';
import { exportToExcel } from '../utils/exportExcel';
import { formatMoney } from '../utils/format';
import { mapOrdersToExcelRows, orderExcelHeaders } from '../utils/orderExcelRows';
import { jsPDF } from 'jspdf';
import { useAuth } from '../context/AuthContext';
import { loadCompanyLogo, drawPdfHeader, drawPdfFooters, PDF_MARGIN } from '../utils/pdfHeader';
import { autoTable } from 'jspdf-autotable';

function formatarDataBR(valor) {
  if (!valor) return '';
  const d = new Date(`${String(valor).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleDateString('pt-BR');
}

async function getReportData(tipo, periodo = {}, perfil = '') {
  if (tipo === 'os') {
    const params = new URLSearchParams();
    if (periodo.inicio) params.set('data_inicio', periodo.inicio);
    if (periodo.fim) params.set('data_fim', periodo.fim);
    const query = params.toString();
    const [osList, clients, osCfg] = await Promise.all([
      apiRequest(query ? `/os?${query}` : '/os'),
      apiRequest('/clientes'),
      apiRequest('/configuracoes/ordens-servico').then(r => r?.dados || {}).catch(() => ({}))
    ]);
    const total = osList.reduce((acc, os) => acc + Number(os.valor_liquido || 0), 0);
    return {
      titulo: 'Relatório Analítico de Ordens de Serviço'
        + (periodo.inicio || periodo.fim
          ? ` (${formatarDataBR(periodo.inicio) || 'início'} a ${formatarDataBR(periodo.fim) || 'hoje'})` : ''),
      rodape: [osCfg.rodapeImpressao, osCfg.termosPadrao,
        osCfg.validadeOrcamentoDias ? `Validade dos orçamentos: ${osCfg.validadeOrcamentoDias} dias.` : '']
        .filter(Boolean).join(' '),
      totalRow: ['', '', '', `Total (${osList.length} OS)`, total, ''],
      sheetName: 'Ordens de Serviço',
      headers: ['Nº OS', 'Cliente', 'Equipamento', 'Status', 'Valor (R$)', 'Abertura'],
      currencyColumns: [4],
      excelHeaders: orderExcelHeaders,
      excelRows: mapOrdersToExcelRows(osList, clients),
      rows: osList.map(os => [
        String(os.numero_os ?? '').padStart(4, '0'),
        os.cliente?.nome_completo || os.cliente_nome || 'N/A',
        `${os.marca || ''} ${os.modelo || ''}`.trim(),
        os.status,
        Number(os.valor_liquido || 0),
        formatarDataBR(os.data_abertura)
      ])
    };
  }

  if (tipo === 'estoque') {
    const [pecas, giro] = await Promise.all([
      apiRequest('/pecas'),
      apiRequest('/pecas/giro').catch(() => [])
    ]);
    const giroPorPeca = new Map(giro.map(g => [String(g.id_peca), g]));
    const valorEstoque = pecas.reduce(
      (acc, p) => acc + Number(p.quantidade_estoque || 0) * Number(p.preco_custo_atual || 0), 0);
    return {
      titulo: 'Relatório de Giro e Posição de Estoque',
      totalRow: ['', '', '', 'Valor em estoque (custo)', valorEstoque, '', ''],
      sheetName: 'Estoque e Peças',
      headers: ['ID', 'Peça', 'Categoria', 'Qtd. Estoque', 'Custo (R$)', 'Entradas 90d', 'Saídas 90d'],
      currencyColumns: [4],
      excelHeaders: [
        'ID Peça', 'Nome da peça', 'Categoria', 'Fornecedor', 'Custo atual (R$)',
        'Preço de venda (R$)', 'Estoque disponível', 'Saldo físico', 'Saldo reservado',
        'Estoque mínimo', 'Entradas (90 dias)', 'Saídas (90 dias)'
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
        Number(peca.estoque_minimo || 0),
        Number(giroPorPeca.get(String(peca.id_peca))?.entradas_90d || 0),
        Number(giroPorPeca.get(String(peca.id_peca))?.saidas_90d || 0)
      ]),
      rows: pecas.map(peca => [
        peca.id_peca,
        peca.nome_peca,
        peca.categoria || '',
        Number(peca.quantidade_estoque || 0),
        Number(peca.preco_custo_atual || 0),
        Number(giroPorPeca.get(String(peca.id_peca))?.entradas_90d || 0),
        Number(giroPorPeca.get(String(peca.id_peca))?.saidas_90d || 0)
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

    const visiveis = perfil === 'Tecnico'
      ? tecnicos.filter(t => osList.some(os => String(os.id_tecnico_responsavel) === String(t.id)))
      : tecnicos;
    return {
      titulo: 'Relatório de Produtividade dos Técnicos'
        + (perfil === 'Tecnico' ? ' (somente suas OS)' : ''),
      totalRow: ['', 'Total', [...produtividade.values()].reduce((a, c) => a + c.atribuidas, 0),
        [...produtividade.values()].reduce((a, c) => a + c.concluidas, 0)],
      sheetName: 'Produtividade',
      headers: ['ID Técnico', 'Nome', 'OS Atribuídas', 'OS Concluídas'],
      currencyColumns: [],
      rows: visiveis.map(tecnico => {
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
    return `R$ ${formatMoney(value)}`;
  }
  return String(value);
}

export function RelatoriosTab({ showToast }) {
  const { empresa, user } = useAuth();
  const [periodo, setPeriodo] = useState({ inicio: '', fim: '' });
  const gerarRelatorioPDF = async (tipo) => {
    try {
      const [report, logo] = await Promise.all([
        getReportData(tipo, periodo, user?.perfil),
        loadCompanyLogo(empresa?.logo_url)
      ]);
      const dataAtual = new Date().toLocaleDateString('pt-BR');
      const doc = new jsPDF();
      doc.setProperties({
        title: report.titulo,
        author: empresa?.nome || empresa?.nome_juridico || '',
        creator: ''
      });

      // Cabeçalho da empresa emissora (logo à esquerda + informações),
      // repetido em todas as páginas; sem marca do sistema.
      const header = { empresa, logo, titulo: report.titulo, dataEmissao: dataAtual };
      const contentY = drawPdfHeader(doc, header);

      autoTable(doc, {
        startY: contentY,
        margin: { top: contentY, left: PDF_MARGIN, right: PDF_MARGIN, bottom: 14 },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) drawPdfHeader(doc, header);
        },
        head: [report.headers],
        body: report.rows.map(row => row.map((value, index) => (
          formatPdfValue(value, index, report.currencyColumns)
        ))),
        foot: report.totalRow
          ? [report.totalRow.map((value, index) => formatPdfValue(value, index, report.currencyColumns))]
          : undefined,
        footStyles: { fillColor: [255, 237, 213], textColor: 30, fontStyle: 'bold' },
        theme: 'grid',
        headStyles: { fillColor: [255, 107, 0], textColor: 255 },
        styles: { fontSize: 9 }
      });

      if (report.rodape) {
        const pageH = doc.internal.pageSize.getHeight();
        doc.setFontSize(8);
        doc.setTextColor(90);
        const linhas = doc.splitTextToSize(report.rodape, doc.internal.pageSize.getWidth() - PDF_MARGIN * 2);
        doc.text(linhas, PDF_MARGIN, pageH - 22);
      }
      drawPdfFooters(doc);
      doc.save(`Relatorio_${tipo}_${dataAtual.replace(/\//g, '-')}.pdf`);
      showToast(`Relatório de ${tipo.toUpperCase()} exportado com sucesso!`);
    } catch (err) {
      showToast(`Erro ao gerar relatório: ${err.message}`, 'error');
    }
  };

  const gerarRelatorioExcel = async (tipo) => {
    try {
      const report = await getReportData(tipo, periodo, user?.perfil);
      const dataAtual = new Date().toISOString().slice(0, 10);
      exportToExcel({
        fileName: `Relatorio_${tipo}_${dataAtual}.xlsx`,
        sheetName: report.sheetName,
        headers: report.excelHeaders || report.headers,
        rows: report.totalRow && !report.excelRows
          ? [...report.rows, report.totalRow]
          : (report.excelRows || report.rows)
      });
      showToast(`Relatório de ${tipo.toUpperCase()} exportado para Excel!`);
    } catch (err) {
      showToast(`Erro ao gerar relatório Excel: ${err.message}`, 'error');
    }
  };

  return (
    <div className="tab-card-padded space-y-4">
      <div className="tab-header">
        <h2 className="tab-title">Relatórios do Sistema</h2>
        <p className="tab-subtitle">Exporte dados operacionais em PDF ou Excel.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="report-card">
          <h3 className="report-card-title">Relatório de OS por Período</h3>
          <p className="report-card-desc">Exporte as ordens de serviço e seus valores. Sem datas, exporta todas.</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold">De
              <input type="date" className="input-dorfic w-full py-2 text-sm" value={periodo.inicio}
                max={periodo.fim || undefined}
                onChange={e => setPeriodo(p => ({ ...p, inicio: e.target.value }))} />
            </label>
            <label className="text-xs font-semibold">Até
              <input type="date" className="input-dorfic w-full py-2 text-sm" value={periodo.fim}
                min={periodo.inicio || undefined}
                onChange={e => setPeriodo(p => ({ ...p, fim: e.target.value }))} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => gerarRelatorioPDF('os')} className="btn-dorfic flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-pdf" aria-hidden="true"></i> PDF
            </button>
            <button type="button" onClick={() => gerarRelatorioExcel('os')} className="btn-dorfic-secondary flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-excel text-emerald-600" aria-hidden="true"></i> Excel
            </button>
          </div>
        </div>

        <div className="report-card">
          <h3 className="report-card-title">Relatório de Giro de Estoque</h3>
          <p className="report-card-desc">Saldos, custos e entradas/saídas dos últimos 90 dias.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => gerarRelatorioPDF('estoque')} className="btn-dorfic flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-pdf" aria-hidden="true"></i> PDF
            </button>
            <button type="button" onClick={() => gerarRelatorioExcel('estoque')} className="btn-dorfic-secondary flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-excel text-emerald-600" aria-hidden="true"></i> Excel
            </button>
          </div>
        </div>

        <div className="report-card">
          <h3 className="report-card-title">Produtividade de Técnicos</h3>
          <p className="report-card-desc">Veja as OS atribuídas e concluídas por técnico.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => gerarRelatorioPDF('tecnicos')} className="btn-dorfic flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-pdf" aria-hidden="true"></i> PDF
            </button>
            <button type="button" onClick={() => gerarRelatorioExcel('tecnicos')} className="btn-dorfic-secondary flex items-center justify-center gap-1 px-2 py-2 text-xs">
              <i className="fa-solid fa-file-excel text-emerald-600" aria-hidden="true"></i> Excel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
