// Seed rich demo catalog (60 products). Usage:
//   MONGO_URI=mongodb://localhost:27017/ai_commerce_os npm run seed
//   npm run seed -- --demo   (writes public/demo-catalog.json, no Mongo needed)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO_CATALOG } from '../src/seed/catalog.data.js';

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const toProduct = (p, categoryId, brandId) => ({
  name: p.name, slug: p.slug, description: p.description, categoryId, brandId,
  basePrice: p.price * 100, currency: 'INR', status: 'active',
  images: [{ url: `https://picsum.photos/seed/${p.slug}/600/400`, altText: p.name, isPrimary: true, order: 0 }],
  variants: [{ sku: `DEMO-${p.slug.toUpperCase().slice(0, 24)}`, isDefault: true }],
  searchKeywords: p.keywords, ratingAverage: p.rating, ratingCount: p.ratingCount,
});

if (process.argv.includes('--demo')) {
  const items = DEMO_CATALOG.map((p, i) => ({ _id: `demo-${i + 1}`, ...toProduct(p, slugify(p.category), slugify(p.brand)), category: p.category, brand: p.brand, mrp: p.mrp * 100, stock: p.stock, emoji: p.emoji }));
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'demo-catalog.json');
  fs.writeFileSync(out, JSON.stringify({ data: { items } }, null, 2));
  console.log(`Demo catalog written: ${items.length} products -> ${out}`);
  process.exit(0);
}

const mongoose = (await import('mongoose')).default;
const { Product } = await import('../src/modules/products/product.model.js');
const { Category } = await import('../src/modules/products/category.model.js');
const { Brand } = await import('../src/modules/products/brand.model.js');
const { Inventory } = await import('../src/modules/inventory/inventory.model.js');
await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/ai_commerce_os');
let n = 0;
for (const p of DEMO_CATALOG) {
  const cat = await Category.findOneAndUpdate({ slug: slugify(p.category) }, { name: p.category, slug: slugify(p.category), isActive: true }, { upsert: true, new: true });
  const brand = await Brand.findOneAndUpdate({ slug: slugify(p.brand) }, { name: p.brand, slug: slugify(p.brand), isActive: true }, { upsert: true, new: true });
  const prod = await Product.findOneAndUpdate({ slug: p.slug }, toProduct(p, cat._id, brand._id), { upsert: true, new: true });
  await Inventory.findOneAndUpdate({ sku: prod.variants[0].sku }, { productId: prod._id, variantId: prod.variants[0]._id, sku: prod.variants[0].sku, stockQuantity: p.stock, lowStockThreshold: 10 }, { upsert: true });
  n++;
}
console.log(`Seeded ${n} products with categories, brands and inventory.`);
await mongoose.disconnect();
