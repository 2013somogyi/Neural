export const orderExcelHeaders = [
  'Nº OS',
  'Tipo de documento',
  'Cliente',
  'Código do cliente',
  'Status',
  'Prioridade',
  'Técnico responsável',
  'Tipo de equipamento',
  'Marca',
  'Modelo',
  'Número de série',
  'Relato do problema',
  'Condições do equipamento',
  'Acessórios',
  'Observações técnicas',
  'Local de atendimento',
  'OS de garantia?',
  'OS de origem da garantia',
  'Prazo de garantia (dias)',
  'Fim da garantia',
  'Termo de garantia',
  'Data de abertura',
  'Data de aprovação',
  'Data de agendamento',
  'Data de conclusão',
  'Subtotal (R$)',
  'Desconto (%)',
  'Desconto (R$)',
  'Valor líquido (R$)',
  'Motivo do cancelamento',
  'Assinatura do cliente',
  'Data da assinatura'
];

export function mapOrdersToExcelRows(orders, clients = [], allOrders = orders) {
  const orderNumbers = new Map(allOrders.map(order => [
    String(order.id_os),
    `000${order.numero_os}`
  ]));

  return orders.map(order => {
    const clientId = order.id_cliente ?? order.cliente?.id_cliente ?? order.cliente_id;
    const client = clients.find(candidate => String(candidate.id_cliente) === String(clientId));
    const warrantyOrigin = order.os_garantia_origem_id
      ? orderNumbers.get(String(order.os_garantia_origem_id)) || ''
      : '';

    return [
      `000${order.numero_os ?? ''}`,
      order.tipo_documento || '',
      order.cliente?.nome_completo || order.cliente_nome || client?.nome_completo || '',
      client?.codigo || '',
      order.status || '',
      order.prioridade || '',
      order.tecnico?.nome || order.tecnico_nome || '',
      order.equipamento_tipo || '',
      order.marca || order.equipamento_marca || '',
      order.modelo || order.equipamento_modelo || '',
      order.numero_serie || order.equipamento_identificador || '',
      order.relato_problema || order.relato || '',
      order.condicoes_equipamento || '',
      order.acessorios || '',
      order.observacoes_tecnico || '',
      order.local_atendimento || '',
      order.garantia ? 'Sim' : 'Não',
      warrantyOrigin,
      order.prazo_garantia_dias ?? '',
      order.data_fim_garantia || '',
      order.termo_garantia || '',
      order.aberta_em || order.data_abertura || '',
      order.data_aprovacao || '',
      order.data_agendamento || '',
      order.concluida_em || order.data_fechamento || order.data_conclusao || '',
      Number(order.valor_total ?? order.subtotal ?? 0),
      Number(order.desconto_percentual || 0),
      Number(order.valor_desconto || 0),
      Number(order.valor_liquido || 0),
      order.motivo_cancelamento || '',
      order.assinatura_cliente_url || '',
      order.data_assinatura || ''
    ];
  });
}
