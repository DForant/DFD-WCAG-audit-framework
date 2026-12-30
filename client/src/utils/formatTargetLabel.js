export function formatTargetLabel(target) {
  if (!target) return '';
  if (typeof target === 'string') {
    return target;
  }
  if (typeof target === 'object') {
    return target.filename || target.name || target.url || target.path || 'Uploaded HTML file';
  }
  return String(target);
}

export function formatTargetsList(targets = []) {
  if (!Array.isArray(targets)) return '';
  return targets.map(formatTargetLabel).join(', ');
}

export default { formatTargetLabel, formatTargetsList };
