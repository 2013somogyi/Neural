let statusConfig = {};

export function setStatusConfig(items) {
  statusConfig = Object.fromEntries((items || []).map(item => [item.status_base, item]));
}

export function statusLabel(status) {
  return statusConfig[status]?.rotulo || status;
}

export function statusColor(status) {
  return statusConfig[status]?.cor || '#64748B';
}
