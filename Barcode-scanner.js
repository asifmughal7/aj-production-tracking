// بارکوڈ/کیو آر اسکینر ماڈیول
class BarcodeScanner {
  constructor(videoElementId, onScanSuccess) {
    this.videoElementId = videoElementId;
    this.onScanSuccess = onScanSuccess;
    this.html5QrCode = null;
  }

  start() {
    this.html5QrCode = new Html5Qrcode(this.videoElementId);
    this.html5QrCode.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      (decodedText, decodedResult) => {
        // اسکین کامیاب ہونے پر
        this.onScanSuccess(decodedText);
      },
      (errorMessage) => {
        // اسکیننگ کے دوران عام غلطیاں نظر انداز کریں
      }
    ).catch(err => {
      console.error("کیمرہ شروع کرنے میں مسئلہ:", err);
    });
  }

  async stop() {
    if (this.html5QrCode) {
      await this.html5QrCode.stop();
      this.html5QrCode.clear();
    }
  }
}

// مین لاجک کے ساتھ انٹیگریشن
document.addEventListener('DOMContentLoaded', () => {
  const scanner = new BarcodeScanner('qr-reader', async (qrData) => {
    // 1. اسکین شدہ ڈیٹا سے آرڈر/دروازہ کوڈ حاصل کریں
    console.log("اسکین شدہ ڈیٹا:", qrData);
    
    // 2. موجودہ لاگ ان یوزر کا رول چیک کریں (مثلاً: Shreed, Sanfara)
    const userRole = getCurrentUserRole(); 
    
    // 3. فائر بیس پر متعلقہ ڈپارٹمنٹ کا کاؤنٹر اپڈیٹ کریں
    await updateStageQuantityInFirebase(qrData, userRole);
    
    // 4. فوری فیڈبک دیں
    showNotification(`آرڈر ${qrData} کو ${userRole} مرحلے میں اپڈیٹ کر دیا گیا۔`);
  });
});
