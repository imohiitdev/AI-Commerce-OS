#!/usr/bin/env python3
"""Generate a distinct local SVG product image for every demo product.

No external photo service: images live in public/images/products/<slug>.svg,
always load offline, and match the product (icon + brand + name).
Run: python3 scripts/generate-product-images.py
"""
import json, html, os, textwrap

ROOT = os.path.join(os.path.dirname(__file__), "..")
CATALOG = os.path.join(ROOT, "public", "demo-catalog.json")
OUT = os.path.join(ROOT, "public", "images", "products")

CATEGORY_GRADIENTS = {
    "Electronics": ("#0ea5e9", "#6366f1"),
    "Fashion": ("#ec4899", "#f59e0b"),
    "Home & Kitchen": ("#f97316", "#ef4444"),
    "Beauty & Personal Care": ("#a855f7", "#ec4899"),
    "Sports & Fitness": ("#22c55e", "#0ea5e9"),
    "Books & More": ("#eab308", "#f97316"),
}

# keyword -> product icon (first match wins)
ICONS = [
    ("earbuds", "🎵"), ("laptop", "💻"), ("smartwatch", "⌚"), ("speaker", "🔊"),
    ("power-bank", "🔋"), ("smart-tv", "📺"), ("keyboard", "⌨️"), ("mouse", "🖱️"),
    ("headphones", "🎧"), ("camera", "📷"), ("running-shoes", "👟"), ("shirt", "👕"),
    ("jeans", "👖"), ("dress", "👗"), ("wallet", "👛"), ("sunglasses", "🕶️"),
    ("trekking", "🥾"), ("hoodie", "🧥"), ("analog-watch", "🕰️"), ("backpack", "🎒"),
    ("air-fryer", "🍟"), ("coffee", "☕"), ("cookware", "🍳"), ("humidifier", "💨"),
    ("vacuum", "🤖"), ("insulated-bottle", "🍶"), ("chair", "🪑"), ("lamp", "💡"),
    ("containers", "🫙"), ("purifier", "🌬️"), ("serum", "💧"), ("shampoo", "🧴"),
    ("lipstick", "💄"), ("trimmer", "✂️"), ("moisturizer", "🧴"), ("sunscreen", "☀️"),
    ("toothbrush", "🪥"), ("hair-oil", "🫒"), ("nail", "💅"), ("essential-oils", "🌿"),
    ("resistance", "🏋️"), ("yoga-mat", "🧘"), ("dumbbell", "🏋️"), ("water-bottle", "💧"),
    ("jump-rope", "🪢"), ("tent", "⛺"), ("helmet", "⛑️"), ("foam-roller", "🧘"),
    ("racket", "🏸"), ("tracker", "⌚"),
]
BOOK_ICONS = ["📖", "🚀", "🐍", "🏛️", "🧒", "🧘", "📈", "🔬", "🍛", "✈️"]

def icon_for(item, index_in_category):
    slug = item["slug"]
    for key, icon in ICONS:
        if key in slug:
            return icon
    if item.get("category") == "Books & More":
        return BOOK_ICONS[index_in_category % len(BOOK_ICONS)]
    return "🛍️"

def svg(item, icon):
    c1, c2 = CATEGORY_GRADIENTS.get(item.get("category"), ("#334155", "#0ea5e9"))
    name = html.escape(item["name"])
    brand = html.escape(item.get("brand") or "")
    lines = textwrap.wrap(item["name"], width=30)[:2]
    tspans = "".join(
        f'<tspan x="300" dy="{0 if i == 0 else 30}">{html.escape(line)}</tspan>'
        for i, line in enumerate(lines)
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400" role="img" aria-label="{name}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/>
    </linearGradient>
  </defs>
  <rect width="600" height="400" fill="url(#g)"/>
  <circle cx="90" cy="60" r="120" fill="#ffffff" opacity="0.14"/>
  <circle cx="540" cy="360" r="150" fill="#000000" opacity="0.16"/>
  <circle cx="500" cy="70" r="46" fill="#ffffff" opacity="0.18"/>
  <rect x="150" y="46" width="300" height="220" rx="28" fill="#ffffff" opacity="0.94"/>
  <text x="300" y="205" font-size="132" text-anchor="middle">{icon}</text>
  <text x="300" y="308" font-family="system-ui,Segoe UI,Roboto,sans-serif" font-size="25" font-weight="700" fill="#ffffff" text-anchor="middle">{tspans}</text>
  <text x="300" y="376" font-family="system-ui,Segoe UI,Roboto,sans-serif" font-size="19" letter-spacing="3" fill="#ffffff" opacity="0.9" text-anchor="middle">{brand.upper()}</text>
</svg>
'''

def main():
    items = json.load(open(CATALOG))["data"]["items"]
    os.makedirs(OUT, exist_ok=True)
    per_category = {}
    for item in items:
        cat = item.get("category", "")
        idx = per_category.get(cat, 0)
        per_category[cat] = idx + 1
        path = os.path.join(OUT, item["slug"] + ".svg")
        with open(path, "w", encoding="utf-8") as f:
            f.write(svg(item, icon_for(item, idx)))
    print(f"Wrote {len(items)} product images -> {OUT}")

if __name__ == "__main__":
    main()
