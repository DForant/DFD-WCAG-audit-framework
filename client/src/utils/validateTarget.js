export function validateTarget(input, existingTargets = []) {
  if (!input || (typeof input !== 'string' && typeof input !== 'object')) {
    return { valid: false, error: 'Target input cannot be empty.' };
  }

  let targetIdentifier = '';
  if (typeof input === 'object' && input !== null) {
    targetIdentifier = input.filename || '';
  } else {
    targetIdentifier = input.trim();
  }

  if (!targetIdentifier) {
    return { valid: false, error: 'Target input cannot be empty.' };
  }

  const existingIdentifiers = existingTargets.map(t => (
    typeof t === 'object' && t !== null ? t.filename : t
  ));

  if (existingIdentifiers.includes(targetIdentifier)) {
    return { valid: false, error: 'This target has already been added.' };
  }

  if (typeof input === 'object') {
    return { valid: true, normalized: input };
  }

  if (/ /.test(targetIdentifier) && !targetIdentifier.startsWith('file://')) {
    return { valid: false, error: 'Please enter a valid URL or local file path.' };
  }

  let normalized = targetIdentifier;

  const isHttp = /^https?:\/\//i.test(normalized);
  const isFileUri = /^file:\/\//i.test(normalized);
  const hasOtherProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(normalized) && !isHttp && !isFileUri;

  if (hasOtherProtocol) {
    return { valid: false, error: 'Please enter a valid URL or local file path.' };
  }

  const isLocalPath =
    !isHttp &&
    !isFileUri &&
    (/^[a-zA-Z]:[\\/]/.test(normalized) ||
      /^\.{1,2}[\\/]/.test(normalized) ||
      normalized.startsWith('/') ||
      /\.html?$/i.test(normalized) ||
      ((normalized.includes('/') || normalized.includes('\\')) && !normalized.includes('.')));

  let isValid = false;

  if (isFileUri || isLocalPath) {
    isValid = true;
  } else {
    if (!isHttp) {
      normalized = `https://${normalized}`;
    }

    try {
      const parsed = new URL(normalized);
      const host = parsed.hostname;
      const isLocalhost = host === 'localhost';
      const isIpv4 = /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
      const hasValidTld = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(host);

      isValid = isLocalhost || isIpv4 || hasValidTld;
    } catch {
      isValid = false;
    }
  }

  if (!isValid) {
    return { valid: false, error: 'Please enter a valid URL or local file path.' };
  }

  return { valid: true, normalized };
}

export default { validateTarget };
