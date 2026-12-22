(function () {
  // إصلاح: زرار كاميرا البيع يضيف للفاتورة دايماً
  const cam = document.querySelector('[onclick="openScanner()"]');
  if (cam) cam.addEventListener('click', () => { scannerTarget = 'pos'; }, true);

  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = '<h3 style="margin-top:0">النسخة الاحتياطية</h3>' +
    '<div class="actions">' +
    '<button class="btn" type="button" id="bk-save">حفظ نسخة</button>' +
    '<button class="btn secondary" type="button" id="bk-load">استرجاع نسخة</button>' +
    '</div><input id="bk-file" type="file" class="hidden">';
  document.getElementById('view-rep').prepend(card);

  document.getElementById('bk-save').onclick = () => {
    const blob = new Blob([JSON.stringify({ products, sales })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cashier-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const file = document.getElementById('bk-file');
  document.getElementById('bk-load').onclick = () => file.click();
  file.onchange = async () => {
    if (!file.files[0]) return;
    try {
      const data = JSON.parse(await file.files[0].text());
      if (!Array.isArray(data.products) || !Array.isArray(data.sales)) throw new Error();
      if (confirm('هيتم استبدال المخزن والفواتير الحالية بالنسخة. موافق؟')) {
        products = data.products;
        sales = data.sales;
        saveData();
        clearCart();
        renderPosProducts();
        renderInventory();
        renderReports();
        alert('تم استرجاع النسخة');
      }
    } catch (_) {
      alert('الملف ده مش نسخة احتياطية صحيحة');
    }
    file.value = '';
  };
})();
