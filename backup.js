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
    const blob = new Blob([JSON.stringify({ products, sales, expenses: JSON.parse(localStorage.getItem('pos_expenses') || '[]'), debtPayments: JSON.parse(localStorage.getItem('pos_debt_payments') || '[]') })], { type: 'application/json' });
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
        localStorage.setItem('pos_expenses', JSON.stringify(data.expenses || []));
        localStorage.setItem('pos_debt_payments', JSON.stringify(data.debtPayments || []));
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

// طباعة الفاتورة على طابعة حرارية 58 مم
(function () {
  const style = document.createElement('style');
  style.textContent = '#receipt{display:none}' +
    '@media print{@page{size:58mm auto;margin:0}body>*{display:none!important}' +
    'body{background:#fff}body>#receipt{display:block!important;width:48mm;margin:0 auto;color:#000;font-size:11px}' +
    '#receipt h2{font-size:14px;text-align:center;margin:4px 0}#receipt table{font-size:11px}' +
    '#receipt th,#receipt td{padding:2px 0;border-bottom:1px dashed #000}}';
  document.head.appendChild(style);

  const receipt = document.createElement('div');
  receipt.id = 'receipt';
  document.body.appendChild(receipt);

  const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  const btn = document.createElement('button');
  btn.className = 'btn secondary';
  btn.type = 'button';
  btn.textContent = 'طباعة آخر فاتورة';
  btn.onclick = () => {
    const s = sales[0];
    if (!s) return showPosStatus('مفيش فواتير لسه', true);
    receipt.innerHTML = '<h2>كاشير المحل</h2><div>فاتورة #' + esc(s.id) + '</div><div>' + esc(s.date) + '</div><div>طريقة الدفع: ' + esc(s.payment || 'نقدي') + '</div>' +
      '<table><tr><th>الصنف</th><th>الكمية</th><th>السعر</th></tr>' +
      s.items.map(i => '<tr><td>' + esc(i.name) + '</td><td>' + esc(i.qty) + '</td><td>' + (i.price * i.qty).toFixed(2) + '</td></tr>').join('') +
      '</table>' + (s.discount ? '<div>الخصم: ' + esc(s.discount) + '</div>' : '') + '<h2>الإجمالي: ' + Number(s.total).toFixed(2) + '</h2><div style="text-align:center">شكراً لزيارتكم</div>';
    window.print();
  };
  document.querySelector('[onclick="checkout()"]').parentElement.appendChild(btn);
})();

// طريقة الدفع
(function () {
  const select = document.createElement('select');
  select.style.cssText = 'width:100%;padding:10px;margin-bottom:8px;border-radius:8px;border:1px solid var(--border);font-size:1rem';
  ['نقدي', 'فيزا', 'إنستاباي', 'محفظة إلكترونية'].forEach(m => select.add(new Option('طريقة الدفع: ' + m, m)));
  const paid = document.getElementById('paid-amount');
  paid.before(select);

  const oldCheckout = window.checkout;
  window.checkout = function () {
    const count = sales.length;
    oldCheckout();
    if (sales.length > count) {
      sales[0].payment = select.value;
      saveData();
      select.value = 'نقدي';
    }
  };

  const oldReports = window.renderReports;
  window.renderReports = function () {
    oldReports();
    document.querySelectorAll('#sales-body tr').forEach((row, i) => {
      const line = document.createElement('div');
      line.className = 'muted';
      line.textContent = sales[i].payment || 'نقدي';
      row.cells[2].appendChild(line);
    });
  };
})();

// تصدير الأسعار لصفحة العميل
(function () {
  const btn = document.createElement('button');
  btn.className = 'btn secondary';
  btn.type = 'button';
  btn.textContent = 'تصدير الأسعار للعملاء';
  btn.onclick = () => {
    const list = products.filter(p => p.barcode && !p.weighed).map(p => ({ barcode: p.barcode, name: p.name, price: p.price }));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(list)], { type: 'application/json' }));
    a.download = 'prices.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  document.getElementById('bk-save').parentElement.appendChild(btn);
})();

// الإدخال السريع بالباركود
(function () {
  const el = id => document.getElementById(id);

  async function intake(code) {
    code = code.trim();
    if (!code) return;
    switchTab('inv');
    const found = products.find(p => p.barcode === code);
    if (found) {
      editProduct(found.id);
      el('p-qty').select();
      return;
    }
    resetProductForm();
    el('p-barcode').value = code;
    el('p-name').focus();
    try {
      const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=product_name,product_name_ar,brands');
      const p = (await r.json()).product;
      const name = p && (p.product_name_ar || p.product_name);
      if (name && el('p-barcode').value === code && !el('p-name').value) {
        el('p-name').value = (name + ' ' + (p.brands || '')).trim();
        el('p-price').focus();
      }
    } catch (_) {}
  }

  // الكاميرا
  const oldDetected = window.onBarcodeDetected;
  window.onBarcodeDetected = function (text) {
    const code = String(text || '').trim();
    if (code && (scannerTarget === 'inv' || !products.some(p => p.barcode === code))) {
      playBeep();
      closeScanner();
      intake(code);
    } else {
      oldDetected(text);
    }
  };

  // قارئ البلوتوث (بيدوس إدخال بعد الكود)
  const onEnter = (id, fn) => el(id).addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); fn(el(id).value); }
  });
  onEnter('p-barcode', intake);
  onEnter('pos-search', v => {
    if (/^\d{6,}$/.test(v.trim()) && !products.some(p => p.barcode === v.trim())) {
      el('pos-search').value = '';
      intake(v);
    }
  });
  onEnter('p-name', () => el('p-price').focus());
  onEnter('p-price', () => el('p-qty').focus());
  onEnter('p-qty', () => {
    const ok = el('p-name').value.trim() && el('p-price').value && el('p-qty').value;
    saveProduct();
    if (ok) el('p-barcode').focus();
  });
})();

// المرحلة الأولى: الكمية والخصم والربح والنواقص
(function () {
  const el = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const gross = () => cart.reduce((s, i) => s + i.price * i.qty, 0);

  const discount = make('input', { type: 'number', min: '0', step: '0.01', placeholder: 'الخصم (جنيه)' });
  el('paid-amount').before(discount);
  const off = () => Math.min(Math.max(Number(discount.value) || 0, 0), gross());
  window.calcChange = () => {
    const net = gross() - off();
    el('cart-total').textContent = net.toFixed(2);
    el('change-amount').textContent = Math.max(0, Number(el('paid-amount').value) - net).toFixed(2);
  };
  discount.oninput = () => calcChange();

  const oldCart = window.renderCart;
  window.renderCart = function () {
    oldCart();
    document.querySelectorAll('#cart-body tr').forEach((row, i) => {
      const plus = make('button', { className: 'btn secondary', textContent: '+' });
      plus.onclick = () => addToCart(cart[i].id);
      const minus = make('button', { className: 'btn secondary', textContent: '−' });
      minus.onclick = () => { if ((cart[i].qty -= 1) <= 0) cart.splice(i, 1); renderCart(); };
      row.cells[1].prepend(plus);
      row.cells[1].append(minus);
    });
  };

  const oldClear = window.clearCart;
  window.clearCart = function () { discount.value = ''; oldClear(); };

  const oldCheckout = window.checkout;
  window.checkout = function () {
    const count = sales.length, d = off();
    oldCheckout();
    if (sales.length === count) return;
    const sale = sales[0];
    sale.discount = d;
    sale.total -= d;
    sale.items.forEach(i => { i.cost = (products.find(p => p.id === i.id) || {}).cost; });
    saveData();
  };

  const cost = make('input', { id: 'p-cost', type: 'number', step: '0.01', placeholder: 'سعر الشرا (للربح)' });
  el('p-qty').after(cost);
  const oldSave = window.saveProduct;
  window.saveProduct = function () {
    const id = el('p-id').value, value = cost.value, before = products.slice();
    oldSave();
    const item = products.find(p => !before.includes(p) && (!id || p.id === id));
    if (item && value !== '') { item.cost = Number(value); saveData(); }
  };
  const oldEdit = window.editProduct;
  window.editProduct = id => { oldEdit(id); const p = products.find(x => x.id === id); cost.value = p && p.cost != null ? p.cost : ''; };
  const oldReset = window.resetProductForm;
  window.resetProductForm = () => { oldReset(); cost.value = ''; };

  const card = make('div', { className: 'card' });
  el('view-rep').prepend(card);
  const oldRep = window.renderReports;
  window.renderReports = function () {
    oldRep();
    const today = sales.filter(s => new Date(s.id).toDateString() === new Date().toDateString());
    let total = 0, profit = 0, unknown = 0;
    today.forEach(s => {
      total += s.total;
      profit -= s.discount || 0;
      s.items.forEach(i => { if (i.cost != null) profit += (i.price - i.cost) * i.qty; else unknown++; });
    });
    card.textContent = '';
    const line = t => card.append(make('div', { textContent: t }));
    line('مبيعات النهارده: ' + total.toFixed(2));
    line('ربح النهارده: ' + profit.toFixed(2) + (unknown ? ' (فيه أصناف من غير سعر شرا)' : ''));
    line('⚠️ النواقص (5 أو أقل):');
    const low = products.filter(p => p.qty <= 5);
    low.forEach(p => line('• ' + p.name + ': ' + p.qty));
    if (!low.length) line('مفيش نواقص');
  };
})();

// المرحلة التانية: الآجل وواتساب والمرتجع
(function () {
  const el = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const button = (text, fn) => make('button', { type: 'button', className: 'btn secondary', textContent: text, onclick: fn });
  const paidList = () => JSON.parse(localStorage.getItem('pos_debt_payments') || '[]');
  const openChat = (phone, text) => {
    const n = String(phone || '').replace(/\D/g, '').replace(/^0(?=1)/, '20');
    window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(text), '_blank');
  };
  const sendSale = s => openChat(s.phone, 'كاشير المحل\nفاتورة #' + s.id + '\n' + s.date + '\n' +
    s.items.map(i => i.name + ' × ' + i.qty + ' = ' + (i.price * i.qty).toFixed(2)).join('\n') +
    (s.discount ? '\nالخصم: ' + s.discount : '') + '\nالإجمالي: ' + s.total.toFixed(2));

  const select = document.querySelector('#view-pos select');
  select.add(new Option('طريقة الدفع: آجل', 'آجل'));
  const customer = make('input', { placeholder: 'اسم العميل (لازم في الآجل)' });
  const phone = make('input', { type: 'tel', placeholder: 'رقم واتساب (اختياري)' });
  select.before(customer, phone);

  const oldCheckout = window.checkout;
  window.checkout = function () {
    const count = sales.length, name = customer.value.trim();
    if (select.value === 'آجل' && !name) return showPosStatus('اكتب اسم العميل', true);
    oldCheckout();
    if (sales.length === count) return;
    sales[0].customer = name;
    sales[0].phone = phone.value.trim();
    saveData();
    customer.value = phone.value = '';
  };
  document.querySelector('[onclick="checkout()"]').parentElement.appendChild(
    button('واتساب', () => sales[0] && sales[0].items.length ? sendSale(sales[0]) : showPosStatus('مفيش فاتورة', true)));

  function giveBack(s) {
    const list = s.items.map((i, n) => (n + 1) + '- ' + i.name + ' × ' + i.qty).join('\n');
    const pick = prompt('رقم الصنف المرتجع (أو 0 للفاتورة كلها)\n' + list);
    if (pick === null || pick.trim() === '') return;
    const n = Number(pick);
    let back;
    if (n === 0) back = s.items.map(i => ({ ...i }));
    else {
      const item = s.items[n - 1];
      if (!item) return alert('رقم غير صحيح');
      const answer = prompt('الكمية المرتجعة من ' + item.name, item.qty);
      if (answer === null) return;
      const qty = Number(answer);
      if (!(qty > 0 && qty <= item.qty)) return alert('كمية غير صحيحة');
      back = [{ ...item, qty }];
    }
    const sum = list => list.reduce((t, i) => t + i.price * i.qty, 0);
    const ratio = sum(back) / sum(s.items);
    const refund = Math.round(s.total * ratio * 100) / 100;
    if (!confirm('قيمة المرتجع ' + refund.toFixed(2) + '، موافق؟')) return;
    back.forEach(b => {
      const p = products.find(x => x.id === b.id);
      if (p) p.qty = Math.round((p.qty + b.qty) * 1000) / 1000;
      const line = s.items.find(i => i.id === b.id);
      line.qty = Math.round((line.qty - b.qty) * 1000) / 1000;
    });
    s.items = s.items.filter(i => i.qty > 0);
    s.discount = Math.round((s.discount || 0) * (1 - ratio) * 100) / 100;
    s.total = Math.round((s.total - refund) * 100) / 100;
    s.returnedTotal = (s.returnedTotal || 0) + refund;
    // مرتجع نقدي لفاتورة قديمة بيتخصم من درج النهارده
    if ((s.payment || 'نقدي') === 'نقدي' && new Date(s.id).toDateString() !== new Date().toDateString()) {
      const spent = JSON.parse(localStorage.getItem('pos_expenses') || '[]');
      spent.push({ note: 'مرتجع فاتورة ' + s.id, amount: refund, at: Date.now() });
      localStorage.setItem('pos_expenses', JSON.stringify(spent));
    }
    saveData();
    renderReports();
    renderPosProducts();
  }

  const debts = make('div', { className: 'card' });
  el('view-rep').prepend(debts);
  const oldRep = window.renderReports;
  window.renderReports = function () {
    oldRep();
    document.querySelectorAll('#sales-body tr').forEach((row, i) => {
      const s = sales[i];
      if (s.returnedTotal) row.cells[0].append(make('div', { textContent: 'مرتجع: ' + s.returnedTotal.toFixed(2) }));
      if (!s.items.length) return;
      const box = make('div', { className: 'actions' });
      box.append(button('واتساب', () => sendSale(s)), button('مرتجع', () => giveBack(s)));
      row.cells[0].append(box);
    });

    const book = {};
    sales.filter(s => s.payment === 'آجل').forEach(s => {
      const c = book[s.customer] || (book[s.customer] = { due: 0, phone: '' });
      c.due += s.total;
      c.phone = c.phone || s.phone;
    });
    paidList().forEach(x => { if (book[x.name]) book[x.name].due -= x.amount; });
    debts.textContent = '';
    debts.append(make('h3', { textContent: 'دفتر الآجل' }));
    Object.entries(book).filter(([, c]) => Math.abs(c.due) > 0.004).forEach(([name, c]) => {
      const box = make('div', { className: 'actions' });
      box.append(make('strong', { textContent: name + (c.due > 0 ? ' عليه ' : ' له ') + Math.abs(c.due).toFixed(2) }),
        button('سداد', () => {
          const amount = Number(prompt('المبلغ المدفوع من ' + name));
          if (!(amount > 0)) return;
          localStorage.setItem('pos_expenses', JSON.stringify(data.expenses || []));
        localStorage.setItem('pos_debt_payments', JSON.stringify([...paidList(), { name, amount, at: Date.now() }]));
          renderReports();
        }),
        button('تذكير', () => openChat(c.phone, 'أهلاً ' + name + '، المتبقي عليك ' + c.due.toFixed(2) + ' جنيه. شكراً.')));
      debts.append(box);
    });
  };
})();

// المرحلة التالتة: الوزن وQR الفاتورة والمصروفات وكلمة السر
(function () {
  const el = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const button = (text, fn) => make('button', { type: 'button', className: 'btn secondary', textContent: text, onclick: fn });
  const read = key => JSON.parse(localStorage.getItem(key) || '[]');
  const round = n => Math.round(n * 1000) / 1000;

  const weighed = make('input', { type: 'checkbox' });
  weighed.style.width = 'auto';
  const label = make('label');
  label.append(weighed, ' يتباع بالوزن (السعر للكيلو)');
  el('p-cost').after(label);
  el('p-qty').step = 'any';
  const oldSave = window.saveProduct;
  window.saveProduct = function () {
    const id = el('p-id').value, qty = Number(el('p-qty').value), w = weighed.checked, before = products.slice();
    oldSave();
    const item = products.find(p => !before.includes(p) && (!id || p.id === id));
    if (item) { item.qty = qty; item.weighed = w; saveData(); renderInventory(); renderPosProducts(); }
  };
  const oldEdit = window.editProduct;
  window.editProduct = id => { oldEdit(id); weighed.checked = !!(products.find(p => p.id === id) || {}).weighed; };
  const oldReset = window.resetProductForm;
  window.resetProductForm = () => { oldReset(); weighed.checked = false; };

  const oldAdd = window.addToCart;
  window.addToCart = function (id) {
    const p = products.find(x => x.id === id);
    if (!p || !p.weighed) return oldAdd(id);
    const w = Number(prompt('الوزن بالكيلو (مثال: 0.25) - ' + p.name));
    if (!(w > 0)) return;
    const line = cart.find(c => c.id === id);
    const total = round(w + (line ? line.qty : 0));
    if (total > p.qty) return showPosStatus('الكمية أكبر من المتاح', true);
    if (line) line.qty = total; else cart.push({ id, name: p.name, price: Number(p.price), qty: w });
    renderCart();
  };
  const oldCheckout = window.checkout;
  window.checkout = function () {
    oldCheckout();
    products.forEach(p => { p.qty = round(p.qty); });
    saveData();
    renderPosProducts();
  };

  const oldDetected = window.onBarcodeDetected;
  window.onBarcodeDetected = function (text) {
    if (!String(text).startsWith('INV:')) return oldDetected(text);
    if (el('scanner-modal').classList.contains('hidden')) return;
    closeScanner();
    playBeep();
    try {
      let missing = 0;
      JSON.parse(text.slice(4)).forEach(([code, qty]) => {
        const p = products.find(x => x.barcode === code);
        if (!p) return missing++;
        for (let i = 0; i < (p.weighed ? 1 : Math.min(qty, 100)); i++) addToCart(p.id);
      });
      showPosStatus(missing ? 'فيه أصناف مش موجودة: ' + missing : 'تمت إضافة فاتورة العميل، راجع الأعداد', !!missing);
    } catch (_) {
      showPosStatus('كود الفاتورة غير صحيح', true);
    }
  };

  const day = make('div', { className: 'card' });
  el('view-rep').prepend(day);
  const oldRep = window.renderReports;
  window.renderReports = function () {
    oldRep();
    const isToday = t => new Date(t).toDateString() === new Date().toDateString();
    const sum = (list, key) => list.reduce((s, x) => s + x[key], 0);
    const today = sales.filter(s => isToday(s.id));
    const spent = sum(read('pos_expenses').filter(x => isToday(x.at)), 'amount');
    const collected = sum(read('pos_debt_payments').filter(x => isToday(x.at)), 'amount');
    const by = m => sum(today.filter(s => (s.payment || 'نقدي') === m), 'total');
    day.textContent = '';
    const line = t => day.append(make('div', { textContent: t }));
    day.append(make('h3', { textContent: 'تقفيل اليوم' }));
    ['نقدي', 'فيزا', 'إنستاباي', 'محفظة إلكترونية', 'آجل'].forEach(m => line(m + ': ' + by(m).toFixed(2)));
    line('سداد آجل: ' + collected.toFixed(2));
    line('المصروفات: ' + spent.toFixed(2));
    day.append(make('strong', { textContent: 'المفروض في الدرج: ' + (by('نقدي') + collected - spent).toFixed(2) }));
    const box = make('div', { className: 'actions' });
    box.append(button('إضافة مصروف', () => {
      const note = prompt('المصروف في إيه؟');
      const amount = Number(note && prompt('المبلغ'));
      if (!(amount > 0)) return;
      localStorage.setItem('pos_expenses', JSON.stringify([...read('pos_expenses'), { note, amount, at: Date.now() }]));
      renderReports();
    }), button('كلمة السر', () => {
      const pin = prompt('كلمة سر جديدة (سيبها فاضية للإلغاء)');
      if (pin !== null) localStorage.setItem('pos_pin', pin.trim());
    }));
    day.append(box);
  };

  let open = false;
  const oldTab = window.switchTab;
  window.switchTab = function (tab) {
    const pin = localStorage.getItem('pos_pin');
    if (tab === 'pos') open = false;
    else if (pin && !open) {
      if (prompt('كلمة السر') !== pin) return;
      open = true;
    }
    oldTab(tab);
  };
})();

// قبول الأرقام العربية في نوافذ الإدخال
(function () {
  const ask = window.prompt.bind(window);
  window.prompt = (message, value) => {
    const answer = ask(message, value);
    return answer === null ? null : answer.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.');
  };
})();
