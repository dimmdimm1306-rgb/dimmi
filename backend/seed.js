// ============================================================
// seed.js — Data Dummy Lengkap (mulai Februari 2026)
// ============================================================
import crypto from 'crypto';
import db from './database.js';

function hashPassword(p) {
  return crypto.createHash('sha256').update(String(p)).digest('hex');
}
function rnd(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function dt(y, m, d, h = 10, min = 0) {
  return new Date(y, m - 1, d, h, min).toISOString().slice(0, 19).replace('T', ' ');
}

async function seed() {
  console.log('🌱 Seeding database...\n');

  // ─── Users ───
  const users = [
    ['Admin StockKasir', 'Admin', 'admin@stockkasir.local', hashPassword('Admin123'), 'admin', 'Butik StockKasir'],
    ['User Kasir',       'User',  'user@stockkasir.local',  hashPassword('User123'),  'user',  'Butik StockKasir'],
  ];
  for (const u of users) {
    await db.query(
      `INSERT INTO users (name, username, email, password_hash, role, store)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (email) DO UPDATE SET
         username=EXCLUDED.username, password_hash=EXCLUDED.password_hash,
         name=EXCLUDED.name, role=EXCLUDED.role, store=EXCLUDED.store, is_active=1`,
      u
    );
  }
  console.log('✅ Users OK');

  // ─── Categories ───
  const catNames = ['Skincare', 'Makeup', 'Fragrance', 'Haircare', 'Body Care', 'Tools'];
  for (const c of catNames) {
    await db.query(
      `INSERT INTO categories (name, description) VALUES ($1,$2) ON CONFLICT (name) DO NOTHING`,
      [c, `Kategori ${c}`]
    );
  }
  const catRows = (await db.query(`SELECT id, name FROM categories`)).rows;
  const catId = Object.fromEntries(catRows.map(r => [r.name, r.id]));
  console.log('✅ Categories OK');

  // ─── Products (60 produk) ───
  const products = [
    // Skincare (15)
    { sku:'SK-001', name:'Rose Quartz Toner 200ml',         cat:'Skincare',  buy:35000,  sell:65000,  stock:120, unit:'botol' },
    { sku:'SK-002', name:'Botanical Night Serum 30ml',      cat:'Skincare',  buy:50000,  sell:95000,  stock:85,  unit:'botol' },
    { sku:'SK-003', name:'Luminous Day Cream SPF30',        cat:'Skincare',  buy:70000,  sell:130000, stock:95,  unit:'pcs'   },
    { sku:'SK-004', name:'Vitamin C Brightening Serum',     cat:'Skincare',  buy:60000,  sell:110000, stock:110, unit:'botol' },
    { sku:'SK-005', name:'Hyaluronic Acid Moisturizer',     cat:'Skincare',  buy:55000,  sell:98000,  stock:75,  unit:'pcs'   },
    { sku:'SK-006', name:'Retinol Anti-Aging Cream',        cat:'Skincare',  buy:80000,  sell:150000, stock:60,  unit:'pcs'   },
    { sku:'SK-007', name:'Niacinamide Pore Minimizer',      cat:'Skincare',  buy:45000,  sell:82000,  stock:130, unit:'botol' },
    { sku:'SK-008', name:'Foaming Face Wash Gentle',        cat:'Skincare',  buy:20000,  sell:38000,  stock:200, unit:'pcs'   },
    { sku:'SK-009', name:'Micellar Cleansing Water 400ml',  cat:'Skincare',  buy:40000,  sell:72000,  stock:90,  unit:'botol' },
    { sku:'SK-010', name:'Clay Purifying Mask 100g',        cat:'Skincare',  buy:30000,  sell:55000,  stock:145, unit:'pcs'   },
    { sku:'SK-011', name:'Sunscreen SPF50 PA+++ 50ml',      cat:'Skincare',  buy:45000,  sell:85000,  stock:180, unit:'tube'  },
    { sku:'SK-012', name:'Eye Cream Peptide Complex',       cat:'Skincare',  buy:65000,  sell:120000, stock:55,  unit:'pcs'   },
    { sku:'SK-013', name:'Exfoliating AHA BHA Toner',       cat:'Skincare',  buy:50000,  sell:92000,  stock:100, unit:'botol' },
    { sku:'SK-014', name:'Sheet Mask Collagen isi 10',      cat:'Skincare',  buy:25000,  sell:48000,  stock:250, unit:'pack'  },
    { sku:'SK-015', name:'Lip Sleeping Mask Berry',         cat:'Skincare',  buy:22000,  sell:42000,  stock:160, unit:'pcs'   },
    // Makeup (15)
    { sku:'MK-001', name:'Velvet Matte Lipstick Ruby Red',  cat:'Makeup',    buy:25000,  sell:48000,  stock:140, unit:'pcs'   },
    { sku:'MK-002', name:'Velvet Matte Lipstick Nude Pink', cat:'Makeup',    buy:25000,  sell:48000,  stock:155, unit:'pcs'   },
    { sku:'MK-003', name:'Velvet Matte Lipstick Coral',     cat:'Makeup',    buy:25000,  sell:48000,  stock:120, unit:'pcs'   },
    { sku:'MK-004', name:'Eye Liner Waterproof Black',      cat:'Makeup',    buy:18000,  sell:35000,  stock:200, unit:'pcs'   },
    { sku:'MK-005', name:'Mascara Volume & Curl',           cat:'Makeup',    buy:30000,  sell:58000,  stock:110, unit:'pcs'   },
    { sku:'MK-006', name:'Foundation Dewy Finish 30ml',     cat:'Makeup',    buy:55000,  sell:105000, stock:80,  unit:'botol' },
    { sku:'MK-007', name:'BB Cream SPF25 Medium',           cat:'Makeup',    buy:35000,  sell:65000,  stock:130, unit:'tube'  },
    { sku:'MK-008', name:'Eyeshadow Palette 12 Warna',      cat:'Makeup',    buy:60000,  sell:115000, stock:70,  unit:'pcs'   },
    { sku:'MK-009', name:'Blush On Peach Glow',             cat:'Makeup',    buy:28000,  sell:52000,  stock:145, unit:'pcs'   },
    { sku:'MK-010', name:'Setting Powder Translucent',      cat:'Makeup',    buy:32000,  sell:60000,  stock:120, unit:'pcs'   },
    { sku:'MK-011', name:'Highlighter Champagne Gold',      cat:'Makeup',    buy:35000,  sell:68000,  stock:95,  unit:'pcs'   },
    { sku:'MK-012', name:'Concealer Full Coverage',         cat:'Makeup',    buy:30000,  sell:58000,  stock:110, unit:'pcs'   },
    { sku:'MK-013', name:'Lip Gloss Crystal Clear',         cat:'Makeup',    buy:20000,  sell:38000,  stock:175, unit:'pcs'   },
    { sku:'MK-014', name:'Eyebrow Pencil Dark Brown',       cat:'Makeup',    buy:15000,  sell:28000,  stock:220, unit:'pcs'   },
    { sku:'MK-015', name:'Primer Face Pore Filler',         cat:'Makeup',    buy:40000,  sell:75000,  stock:90,  unit:'pcs'   },
    // Fragrance (8)
    { sku:'FR-001', name:'Oud Wood Eau de Parfum 50ml',     cat:'Fragrance', buy:80000,  sell:155000, stock:45,  unit:'botol' },
    { sku:'FR-002', name:'Signature Rose EDP 30ml',         cat:'Fragrance', buy:65000,  sell:125000, stock:60,  unit:'botol' },
    { sku:'FR-003', name:'Fresh Citrus EDT 100ml',          cat:'Fragrance', buy:55000,  sell:105000, stock:75,  unit:'botol' },
    { sku:'FR-004', name:'Midnight Jasmine EDP 50ml',       cat:'Fragrance', buy:75000,  sell:145000, stock:40,  unit:'botol' },
    { sku:'FR-005', name:'Vanilla Dream Parfum 30ml',       cat:'Fragrance', buy:60000,  sell:115000, stock:55,  unit:'botol' },
    { sku:'FR-006', name:'Ocean Breeze EDT 100ml',          cat:'Fragrance', buy:50000,  sell:95000,  stock:80,  unit:'botol' },
    { sku:'FR-007', name:'Floral Bouquet EDP 50ml',         cat:'Fragrance', buy:70000,  sell:135000, stock:50,  unit:'botol' },
    { sku:'FR-008', name:'Body Mist Sakura 250ml',          cat:'Fragrance', buy:30000,  sell:58000,  stock:120, unit:'botol' },
    // Haircare (8)
    { sku:'HC-001', name:'Silk Repair Shampoo 250ml',       cat:'Haircare',  buy:35000,  sell:65000,  stock:150, unit:'botol' },
    { sku:'HC-002', name:'Argan Oil Conditioner 200ml',     cat:'Haircare',  buy:40000,  sell:75000,  stock:130, unit:'botol' },
    { sku:'HC-003', name:'Hair Mask Keratin 200g',          cat:'Haircare',  buy:45000,  sell:85000,  stock:100, unit:'pcs'   },
    { sku:'HC-004', name:'Scalp Serum Anti-Dandruff',       cat:'Haircare',  buy:50000,  sell:95000,  stock:80,  unit:'botol' },
    { sku:'HC-005', name:'Hair Oil Moroccan 50ml',          cat:'Haircare',  buy:38000,  sell:72000,  stock:110, unit:'botol' },
    { sku:'HC-006', name:'Dry Shampoo Spray 150ml',         cat:'Haircare',  buy:28000,  sell:52000,  stock:140, unit:'kaleng' },
    { sku:'HC-007', name:'Leave-In Conditioner Spray',      cat:'Haircare',  buy:32000,  sell:60000,  stock:120, unit:'botol' },
    { sku:'HC-008', name:'Hair Growth Tonic 100ml',         cat:'Haircare',  buy:55000,  sell:105000, stock:70,  unit:'botol' },
    // Body Care (8)
    { sku:'BC-001', name:'Hydrating Body Lotion 250ml',     cat:'Body Care', buy:30000,  sell:58000,  stock:200, unit:'botol' },
    { sku:'BC-002', name:'Whitening Body Scrub 200g',       cat:'Body Care', buy:28000,  sell:52000,  stock:180, unit:'pcs'   },
    { sku:'BC-003', name:'Shea Butter Body Cream 200g',     cat:'Body Care', buy:35000,  sell:65000,  stock:160, unit:'pcs'   },
    { sku:'BC-004', name:'Brightening Body Wash 500ml',     cat:'Body Care', buy:32000,  sell:60000,  stock:190, unit:'botol' },
    { sku:'BC-005', name:'Collagen Body Oil 100ml',         cat:'Body Care', buy:45000,  sell:85000,  stock:90,  unit:'botol' },
    { sku:'BC-006', name:'Foot Cream Softening 75g',        cat:'Body Care', buy:20000,  sell:38000,  stock:220, unit:'tube'  },
    { sku:'BC-007', name:'Hand Cream Rose Extract 50g',     cat:'Body Care', buy:18000,  sell:35000,  stock:250, unit:'tube'  },
    { sku:'BC-008', name:'Bath Salt Lavender 300g',         cat:'Body Care', buy:25000,  sell:48000,  stock:140, unit:'pcs'   },
    // Tools (6)
    { sku:'TL-001', name:'Rose Quartz Face Roller',         cat:'Tools',     buy:25000,  sell:48000,  stock:85,  unit:'pcs'   },
    { sku:'TL-002', name:'Beauty Blender Premium',          cat:'Tools',     buy:15000,  sell:28000,  stock:200, unit:'pcs'   },
    { sku:'TL-003', name:'Jade Gua Sha Stone',              cat:'Tools',     buy:30000,  sell:58000,  stock:70,  unit:'pcs'   },
    { sku:'TL-004', name:'Makeup Brush Set 12pcs',          cat:'Tools',     buy:55000,  sell:105000, stock:60,  unit:'set'   },
    { sku:'TL-005', name:'Eyelash Curler Stainless',        cat:'Tools',     buy:18000,  sell:35000,  stock:150, unit:'pcs'   },
    { sku:'TL-006', name:'Facial Steamer Mini',             cat:'Tools',     buy:85000,  sell:165000, stock:35,  unit:'pcs'   },
  ];

  let prodCount = 0;
  const prodIdMap = {}; // sku -> id
  for (const p of products) {
    const cid = catId[p.cat] || null;
    const res = await db.query(
      `INSERT INTO products (sku, name, category_id, buy_price, sell_price, stock, min_stock, unit)
       VALUES ($1,$2,$3,$4,$5,$6,10,$7)
       ON CONFLICT (sku) DO UPDATE SET
         name=EXCLUDED.name, sell_price=EXCLUDED.sell_price,
         stock=EXCLUDED.stock, updated_at=CURRENT_TIMESTAMP
       RETURNING id`,
      [p.sku, p.name, cid, p.buy, p.sell, p.stock, p.unit]
    );
    const pid = res.rows[0].id;
    prodIdMap[p.sku] = pid;
    await db.query(
      `INSERT INTO stock_movements (product_id, type, quantity, reason, created_at)
       VALUES ($1,'in',$2,'Stok awal',$3)
       ON CONFLICT DO NOTHING`,
      [pid, p.stock, dt(2026, 2, 1)]
    ).catch(() => {});
    prodCount++;
  }
  console.log(`✅ ${prodCount} produk diproses`);


  // ─── Discounts ───
  const discountData = [
    { name:'Valentine Sale',      type:'percentage', value:20, scope:'category', targets:[catId['Skincare'],catId['Makeup']],   start:dt(2026,2,10), end:dt(2026,2,16), status:'expired'   },
    { name:'Flash Makeup Sale',   type:'percentage', value:15, scope:'category', targets:[catId['Makeup']],                     start:dt(2026,3,1),  end:dt(2026,3,15), status:'expired'   },
    { name:'Ramadan Glow',        type:'percentage', value:25, scope:'category', targets:[catId['Skincare'],catId['Body Care']], start:dt(2026,3,20), end:dt(2026,4,10), status:'expired'   },
    { name:'Lebaran Beauty',      type:'nominal',    value:20000, scope:'category', targets:[catId['Fragrance']],               start:dt(2026,4,1),  end:dt(2026,4,20), status:'expired'   },
    { name:'May Day Special',     type:'percentage', value:10, scope:'category', targets:[catId['Tools'],catId['Haircare']],    start:dt(2026,5,1),  end:dt(2026,5,7),  status:'active'    },
    { name:'Weekend Glow',        type:'percentage', value:20, scope:'category', targets:[catId['Skincare']],                   start:dt(2026,5,3),  end:dt(2026,5,10), status:'active'    },
    { name:'Summer Fragrance',    type:'nominal',    value:15000, scope:'category', targets:[catId['Fragrance']],               start:dt(2026,5,15), end:dt(2026,6,15), status:'scheduled' },
  ];

  const existDisc = (await db.query(`SELECT COUNT(*) as c FROM discounts`)).rows[0].c;
  if (parseInt(existDisc) === 0) {
    for (const d of discountData) {
      await db.query(
        `INSERT INTO discounts (name, type, value, scope, target_ids, start_date, end_date, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [d.name, d.type, d.value, d.scope, JSON.stringify(d.targets), d.start, d.end, d.status]
      );
    }
    console.log(`✅ ${discountData.length} diskon ditambahkan`);
  } else {
    console.log('⏭  Diskon sudah ada, skip');
  }

  // ─── Transactions (Feb–Mei 2026) ───
  const existTrx = (await db.query(`SELECT COUNT(*) as c FROM transactions`)).rows[0].c;
  if (parseInt(existTrx) > 0) {
    console.log('⏭  Transaksi sudah ada, skip');
    console.log('\n🎉 Seeding selesai!\n');
    process.exit(0);
  }

  const skuList = Object.keys(prodIdMap);
  const cashiers = ['Admin StockKasir', 'User Kasir'];
  const methods  = ['cash','cash','cash','qris','debit','transfer'];

  // Buat ~300 transaksi dari Feb–Mei 2026
  const txDates = [];
  // Feb: 60 hari kerja
  for (let d = 1; d <= 28; d++) txDates.push({ y:2026, m:2, d, count: rnd(2,5) });
  // Mar: 31 hari
  for (let d = 1; d <= 31; d++) txDates.push({ y:2026, m:3, d, count: rnd(2,6) });
  // Apr: 30 hari
  for (let d = 1; d <= 30; d++) txDates.push({ y:2026, m:4, d, count: rnd(2,5) });
  // Mei: 1–6
  for (let d = 1; d <= 6; d++)  txDates.push({ y:2026, m:5, d, count: rnd(3,7) });

  let invoiceSeq = 1;
  let trxTotal = 0;

  for (const { y, m, d, count } of txDates) {
    for (let t = 0; t < count; t++) {
      const hour = rnd(9, 20);
      const min  = rnd(0, 59);
      const createdAt = dt(y, m, d, hour, min);
      const invoiceNo = `INV-${y}${String(m).padStart(2,'0')}${String(d).padStart(2,'0')}-${String(invoiceSeq).padStart(4,'0')}`;
      invoiceSeq++;

      // Pilih 1–4 produk acak
      const itemCount = rnd(1, 4);
      const chosenSkus = [];
      while (chosenSkus.length < itemCount) {
        const s = pick(skuList);
        if (!chosenSkus.includes(s)) chosenSkus.push(s);
      }

      const items = chosenSkus.map(sku => {
        const p = products.find(x => x.sku === sku);
        const qty = rnd(1, 3);
        return { product_id: prodIdMap[sku], name: p.name, qty, price: p.sell };
      });

      const totalAmount = items.reduce((s, i) => s + i.price * i.qty, 0);
      const discAmt = rnd(0, 1) === 1 ? Math.floor(totalAmount * 0.05 / 1000) * 1000 : 0;
      const finalAmount = totalAmount - discAmt;
      const method = pick(methods);
      const cashReceived = method === 'cash' ? Math.ceil(finalAmount / 10000) * 10000 : finalAmount;
      const changeAmt = method === 'cash' ? cashReceived - finalAmount : 0;
      const cashier = pick(cashiers);

      const trxRes = await db.query(
        `INSERT INTO transactions
           (invoice_no, total_amount, discount_amount, final_amount, payment_method, cash_received, change_amount, cashier_name, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [invoiceNo, totalAmount, discAmt, finalAmount, method, cashReceived, changeAmt, cashier, createdAt]
      );
      const trxId = trxRes.rows[0].id;

      for (const item of items) {
        await db.query(
          `INSERT INTO transaction_items
             (transaction_id, product_id, product_name, quantity, unit_price, discount_price, subtotal)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [trxId, item.product_id, item.name, item.qty, item.price, 0, item.price * item.qty]
        );
      }
      trxTotal++;
    }
  }

  console.log(`✅ ${trxTotal} transaksi ditambahkan (Feb–Mei 2026)`);
  console.log('\n🎉 Seeding selesai!\n');
  process.exit(0);
}

setTimeout(seed, 1500);
