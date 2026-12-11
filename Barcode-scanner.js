class BarcodeScanner {
  constructor(containerId, onScanSuccess, onScanError) {
    this.containerId = containerId;
    this.onScanSuccess = onScanSuccess;
    this.onScanError = onScanError || (() => {});
    this.html5QrCode = null;
    this.isRunning = false;
    this.lastRawCode = '';
    this.lastScanTime = 0;
  }

  async start() {
    if (this.isRunning) return;
    if (typeof Html5Qrcode === 'undefined') {
      throw new Error('Html5Qrcode library is not loaded');
    }
    this.html5QrCode = new Html5Qrcode(this.containerId);
    await this.html5QrCode.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 250, height: 150 } },
      async (decodedText) => {
        const clean = String(decodedText || '').trim();
        const now = Date.now();
        if (!clean) return;
        if (clean === this.lastRawCode && now - this.lastScanTime < 1500) return;
        this.lastRawCode = clean;
        this.lastScanTime = now;
        await this.onScanSuccess(clean);
      },
      (errMsg) => {
        this.onScanError(errMsg);
      }
    );
    this.isRunning = true;
  }

  async stop() {
    if (!this.html5QrCode || !this.isRunning) return;
    try {
      await this.html5QrCode.stop();
      await this.html5QrCode.clear();
    } catch (e) {}
    this.isRunning = false;
    this.html5QrCode = null;
  }
}

window.BarcodeScanner = BarcodeScanner;

// ہر رول/صلاحیت کے مطابق مرحلے کی میپنگ (برواز، حلق، لیمینیشن/تلبيس، شريط وغیرہ)
window.ROLE_STAGE_MAP = {
  barwaz: 'remL',
  haluq: 'remK',
  lamination: 'remJ',
  talbees: 'remJ',
  sharit: 'remH',
  sanfara: 'remI',
  flat_saw: 'remF',
  u_saw: 'remG',
  u_molding: 'remM',
  check: 'remN',
  remF: 'remF',
  remG: 'remG',
  remH: 'remH',
  remI: 'remI',
  remJ: 'remJ',
  remK: 'remK',
  remL: 'remL',
  remM: 'remM',
  remN: 'remN'
};

window.getAssignedStageForUser = function (user, parsedType, order) {
  const stageKeys = ['remF', 'remG', 'remH', 'remI', 'remJ', 'remK', 'remL', 'remM', 'remN'];
  const perms = Array.isArray(user?.permissions) ? user.permissions : [];

  // اگر بارکوڈ میں واضح ٹائپ ہو (مثلاً B/BARWAZ یا H/HALUQ یا L/LAMINATION)
  const codeMap = {
    B: 'remL', BARWAZ: 'remL',
    H: 'remK', HALUQ: 'remK',
    LM: 'remJ', LAM: 'remJ', LAMINATION: 'remJ', T: 'remJ', TALBEES: 'remJ',
    SH: 'remH', SHARIT: 'remH',
    SN: 'remI', SANFARA: 'remI',
    F: 'remF', U: 'remG', M: 'remM', C: 'remN', CHECK: 'remN'
  };

  if (user?.isSuperAdmin) {
    if (parsedType && codeMap[parsedType.toUpperCase()]) {
      return codeMap[parsedType.toUpperCase()];
    }
    return stageKeys.find(k => (Number(order?.[k]) || 0) > 0) || 'remN';
  }

  const allowedStages = perms.filter(p => stageKeys.includes(p));
  if (!allowedStages.length) return null;

  if (parsedType && codeMap[parsedType.toUpperCase()]) {
    const requested = codeMap[parsedType.toUpperCase()];
    if (!allowedStages.includes(requested)) {
      return { forbidden: requested };
    }
    return requested;
  }

  return allowedStages.find(k => (Number(order?.[k]) || 0) > 0) || allowedStages[0];
};

window.attachBarcodeScannerUI = function (handlers) {
  let scannerInstance = null;
  let isProcessing = false;

  const modal = document.getElementById('scanner-modal');
  const manualInp = document.getElementById('manual-barcode-inp');
  const statusEl = document.getElementById('scanner-status-text');

  window.openScannerModal = async function () {
    if (!handlers.canUseScanner()) {
      handlers.notify('آپ کے اکاؤنٹ میں سکینر استعمال کرنے کی صلاحیت نہیں ہے', 'err');
      return;
    }
    modal?.classList.remove('hidden');
    if (statusEl) statusEl.textContent = handlers.getRoleHintText();
    if (manualInp) setTimeout(() => manualInp.focus(), 100);

    if (!scannerInstance) {
      scannerInstance = new BarcodeScanner(
        'qr-reader',
        async (decodedText) => {
          if (isProcessing) return;
          isProcessing = true;
          try {
            await window.closeScannerModal();
            await handlers.onBarcodeDetected(decodedText);
          } finally {
            isProcessing = false;
          }
        }
      );
    }
    try {
      await scannerInstance.start();
    } catch (e) {
      if (statusEl) statusEl.textContent = 'کیمرہ دستیاب نہیں، نیچے بارکوڈ لکھ کر Enter دبائیں';
    }
  };

  window.closeScannerModal = async function () {
    modal?.classList.add('hidden');
    if (scannerInstance) {
      await scannerInstance.stop();
    }
  };

  window.handleManualBarcodeSubmit = async function (e) {
    if (e) e.preventDefault();
    if (!manualInp || isProcessing) return;
    const val = String(manualInp.value || '').trim();
    if (!val) return;
    manualInp.value = '';
    isProcessing = true;
    try {
      await window.closeScannerModal();
      await handlers.onBarcodeDetected(val);
    } finally {
      isProcessing = false;
    }
  };
};
