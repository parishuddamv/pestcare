"""
Generates the website's brand illustrations as lightweight SVGs in public/images/site/.

    python3 scripts/illustrations.py

Flat vector style in the brand palette (navy #183153, orange #F28C28, green #2E7D32).
Real photos can replace any file later: keep the same file name, or set a photo URL per service in Admin.
"""
import math
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'images', 'site')

NAVY, NAVY2, ORANGE, GREEN = '#183153', '#24456f', '#F28C28', '#2E7D32'
SKIN, SKIN_D = '#b87a52', '#9c6443'
CREAM, WALL, ROOF = '#fbf4ea', '#f3e6d3', '#b9583b'


# ---------------------------------------------------------------- primitives

def svg(w, h, title, body, bg=None):
    defs = """<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeaf6"/><stop offset="1" stop-color="#f6f1ea"/></linearGradient>
<linearGradient id="tint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef3f9"/><stop offset="1" stop-color="#fbf3ea"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc2e6"/><stop offset="1" stop-color="#5f87b5"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c58b55"/><stop offset="1" stop-color="#a86f3e"/></linearGradient>
<radialGradient id="mist"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
</defs>"""
    back = f'<rect width="{w}" height="{h}" fill="{bg or "url(#tint)"}"/>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img">'
            f'<title>{title}</title>{defs}{back}{body}</svg>')


def g(content, x=0, y=0, s=1, flip=False, rot=0):
    sx = -s if flip else s
    r = f' rotate({rot})' if rot else ''
    return f'<g transform="translate({x:.1f} {y:.1f}) scale({sx} {s}){r}">{content}</g>'


def ground(w, h, y, color='#e9e1d3'):
    return f'<rect x="0" y="{y}" width="{w}" height="{h - y}" fill="{color}"/>'


def mist(x, y, n=14, spread=90, seed=1):
    out = []
    for i in range(n):
        a = (i * 137.5 + seed * 31) % 360
        d = (i / n) * spread
        cx = x + d * math.cos(math.radians(a * .25 - 20)) + d * .9
        cy = y + d * math.sin(math.radians(a)) * .35
        r = 5 + (i % 4) * 3 + d * .08
        out.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="url(#mist)" opacity="{1 - i / n * .6:.2f}"/>')
    return ''.join(out)


def shield(x, y, s=1, fill=ORANGE, check=True):
    p = ('<path d="M0 -40 L32 -28 C32 6 20 28 0 40 C-20 28 -32 6 -32 -28 Z" fill="%s" stroke="#fff" stroke-width="4"/>' % fill)
    if check:
        p += '<path d="M-13 0 L-3 11 L15 -11" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'
    return g(p, x, y, s)


def leaf(x, y, s=1, rot=0, color=GREEN):
    return g(f'<path d="M0 0 C10 -30 40 -38 60 -40 C56 -18 40 4 0 0 Z" fill="{color}"/>'
             f'<path d="M0 0 C18 -14 34 -26 56 -38" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none"/>', x, y, s, rot=rot)


def plant(x, y, s=1):
    leaves = ''.join(leaf(0, 0, .8, r) for r in (-150, -110, -70, -30, -95))
    pot = '<path d="M-26 0 L26 0 L20 40 L-20 40 Z" fill="%s"/><rect x="-30" y="-6" width="60" height="10" rx="3" fill="#d7792a"/>' % ORANGE
    return g(leaves + pot, x, y, s)


def palm(x, y, s=1):
    trunk = '<path d="M0 0 C6 -60 -4 -130 10 -200" stroke="#8a6a46" stroke-width="12" fill="none" stroke-linecap="round"/>'
    fronds = ''.join(
        f'<path d="M10 -200 C{40 * math.cos(math.radians(a)) + 10:.0f} {-200 + 40 * math.sin(math.radians(a)) - 20:.0f} '
        f'{90 * math.cos(math.radians(a)) + 10:.0f} {-200 + 70 * math.sin(math.radians(a)):.0f} '
        f'{110 * math.cos(math.radians(a)) + 10:.0f} {-200 + 95 * math.sin(math.radians(a)) + 10:.0f}" '
        f'stroke="#3f8a45" stroke-width="14" fill="none" stroke-linecap="round"/>'
        for a in (-170, -140, -110, -70, -40, -10, 200, 160))
    return g(trunk + fronds, x, y, s)


# ---------------------------------------------------------------- people

def technician(x, y, s=1, flip=False, tool='sprayer', mask=False, suit=NAVY, pose='spray'):
    """Standing technician, feet at (0,0), about 300 units tall, facing right."""
    parts = []
    if tool in ('sprayer', 'fogger'):
        parts.append('<rect x="-62" y="-210" width="42" height="92" rx="16" fill="#f4f6f8" stroke="#c8d0da" stroke-width="3"/>'
                     f'<rect x="-62" y="-170" width="42" height="14" fill="{GREEN}"/>'
                     '<rect x="-48" y="-222" width="14" height="14" rx="3" fill="#c8d0da"/>')
    parts.append('<path d="M-24 -110 L-30 -4 L-8 -4 L0 -70 L8 -4 L30 -4 L24 -110 Z" fill="#20344f"/>')  # trousers
    parts.append('<rect x="-36" y="-8" width="30" height="10" rx="5" fill="#111"/><rect x="6" y="-8" width="32" height="10" rx="5" fill="#111"/>')
    parts.append(f'<path d="M-34 -214 C-34 -228 34 -228 34 -214 L30 -104 L-30 -104 Z" fill="{suit}"/>')  # shirt
    parts.append(f'<path d="M-12 -224 L0 -206 L12 -224" fill="none" stroke="{ORANGE}" stroke-width="5"/>'
                 f'<path d="M-30 -150 L30 -150" stroke="{ORANGE}" stroke-width="4"/>')
    parts.append(shield(18, -190, .22, ORANGE, False))
    # arms
    if pose == 'spray':
        parts.append(f'<path d="M26 -210 C48 -196 58 -170 78 -160" stroke="{suit}" stroke-width="20" fill="none" stroke-linecap="round"/>'
                     f'<path d="M-26 -206 C-10 -180 20 -168 60 -162" stroke="{suit}" stroke-width="18" fill="none" stroke-linecap="round"/>'
                     '<circle cx="82" cy="-158" r="10" fill="#222"/><circle cx="62" cy="-162" r="9" fill="#222"/>')
        if tool in ('sprayer', 'fogger'):
            w = 'M70 -160 L150 -150' if tool == 'sprayer' else 'M70 -160 L130 -168'
            parts.append(f'<path d="{w}" stroke="#4b5563" stroke-width="6" stroke-linecap="round"/>'
                         '<path d="M-40 -150 C-40 -100 40 -120 66 -160" stroke="#4b5563" stroke-width="4" fill="none"/>')
            if tool == 'fogger':
                parts.append('<rect x="100" y="-184" width="60" height="28" rx="10" fill="#9aa3ad"/>')
        elif tool == 'syringe':
            parts.append('<rect x="84" y="-166" width="54" height="10" rx="4" fill="#e5e7eb" stroke="#9ca3af"/>'
                         f'<rect x="136" y="-163" width="18" height="4" fill="{ORANGE}"/>')
        elif tool == 'drill':
            parts.append('<rect x="80" y="-178" width="56" height="22" rx="6" fill="#f59e0b"/>'
                         '<rect x="134" y="-171" width="26" height="6" fill="#6b7280"/>'
                         '<rect x="86" y="-160" width="16" height="30" rx="4" fill="#374151"/>')
        elif tool == 'clipboard':
            parts.append('<rect x="60" y="-196" width="44" height="58" rx="4" fill="#fff" stroke="#9ca3af" stroke-width="3"/>'
                         f'<path d="M68 -180 L96 -180 M68 -168 L96 -168 M68 -156 L88 -156" stroke="{NAVY}" stroke-width="3"/>')
    else:  # standing, arms down
        parts.append(f'<path d="M30 -210 L40 -130" stroke="{suit}" stroke-width="20" stroke-linecap="round"/>'
                     f'<path d="M-30 -210 L-40 -130" stroke="{suit}" stroke-width="20" stroke-linecap="round"/>'
                     f'<circle cx="41" cy="-124" r="9" fill="{SKIN}"/><circle cx="-41" cy="-124" r="9" fill="{SKIN}"/>')
    # head
    parts.append(f'<rect x="-9" y="-238" width="18" height="16" fill="{SKIN_D}"/>'
                 f'<ellipse cx="0" cy="-262" rx="24" ry="27" fill="{SKIN}"/>'
                 '<path d="M-22 -262 C-24 -246 -12 -236 0 -236 C12 -236 24 -246 22 -262 C18 -250 -18 -250 -22 -262 Z" fill="#2b1d14" opacity=".85"/>'
                 '<circle cx="10" cy="-264" r="3" fill="#1f2937"/>')
    if mask:
        parts.append('<path d="M-4 -258 L24 -258 L22 -242 L-2 -244 Z" fill="#e5e7eb"/>')
    parts.append(f'<path d="M-26 -276 C-24 -300 26 -300 26 -276 Z" fill="{suit}"/>'
                 f'<path d="M14 -278 L44 -274 L40 -268 L12 -270 Z" fill="{suit}"/>'
                 f'<circle cx="0" cy="-290" r="4" fill="{ORANGE}"/>')
    return g(''.join(parts), x, y, s, flip)


# ---------------------------------------------------------------- pests

def cockroach(x, y, s=1, rot=0):
    legs = ''.join(f'<path d="M{sx * 8} {ly} C{sx * 26} {ly - 6} {sx * 34} {ly + 6} {sx * 44} {ly + 14}" stroke="#4a2410" stroke-width="3" fill="none" stroke-linecap="round"/>'
                   for sx in (-1, 1) for ly in (-8, 4, 16))
    body = ('<ellipse cx="0" cy="6" rx="18" ry="30" fill="#7a3e1d"/><ellipse cx="0" cy="-22" rx="14" ry="10" fill="#5a2c12"/>'
            '<path d="M0 -20 L0 34" stroke="#4a2410" stroke-width="2"/><ellipse cx="-6" cy="0" rx="5" ry="14" fill="#9a5a30" opacity=".6"/>'
            '<path d="M-4 -30 C-14 -60 -30 -70 -44 -72 M4 -30 C14 -60 30 -70 44 -72" stroke="#4a2410" stroke-width="2.5" fill="none" stroke-linecap="round"/>')
    return g(legs + body, x, y, s, rot=rot)


def termite(x, y, s=1, rot=0):
    legs = ''.join(f'<path d="M{sx * 5} {ly} L{sx * 20} {ly + 8}" stroke="#a9773f" stroke-width="2.5" stroke-linecap="round"/>' for sx in (-1, 1) for ly in (-6, 0, 6))
    body = ('<ellipse cx="0" cy="18" rx="10" ry="16" fill="#f0d3a6"/><ellipse cx="0" cy="0" rx="7" ry="8" fill="#e8c48e"/>'
            '<ellipse cx="0" cy="-14" rx="8" ry="9" fill="#c4772f"/><path d="M-3 -22 L-8 -30 M3 -22 L8 -30" stroke="#7a4417" stroke-width="2.5"/>'
            '<path d="M-7 12 L7 12 M-8 20 L8 20 M-7 28 L7 28" stroke="#d6b07a" stroke-width="1.5"/>')
    return g(legs + body, x, y, s, rot=rot)


def mosquito(x, y, s=1, rot=0):
    legs = ''.join(f'<path d="M0 0 C{sx * 14} {6 + i * 4} {sx * 30} {14 + i * 10} {sx * (38 + i * 6)} {34 + i * 8}" stroke="#374151" stroke-width="1.6" fill="none"/>'
                   for sx in (-1, 1) for i in range(3))
    body = ('<ellipse cx="-14" cy="-10" rx="18" ry="7" fill="#cfe3f5" opacity=".85" transform="rotate(-25)"/>'
            '<ellipse cx="14" cy="-10" rx="18" ry="7" fill="#cfe3f5" opacity=".85" transform="rotate(25)"/>'
            '<ellipse cx="0" cy="-4" rx="5" ry="7" fill="#4b5563"/><ellipse cx="0" cy="14" rx="4" ry="14" fill="#374151"/>'
            '<path d="M-3 8 L3 8 M-3 14 L3 14 M-3 20 L3 20" stroke="#e5e7eb" stroke-width="1.5"/>'
            '<circle cx="0" cy="-14" r="4" fill="#1f2937"/><path d="M0 -16 L0 -34" stroke="#1f2937" stroke-width="1.6"/>')
    return g(legs + body, x, y, s, rot=rot)


def rat(x, y, s=1, flip=False):
    p = ('<path d="M-60 10 C-100 20 -120 -10 -150 0" stroke="#c9a7a0" stroke-width="5" fill="none" stroke-linecap="round"/>'
         '<ellipse cx="-10" cy="0" rx="58" ry="34" fill="#8b8f96"/><ellipse cx="-14" cy="10" rx="40" ry="18" fill="#a3a7ad"/>'
         '<path d="M30 -20 C70 -10 80 6 70 14 C56 20 40 16 28 14 Z" fill="#8b8f96"/>'
         '<circle cx="34" cy="-26" r="13" fill="#9ca0a7"/><circle cx="34" cy="-26" r="7" fill="#e7b9b2"/>'
         '<circle cx="58" cy="-2" r="3.5" fill="#111"/><circle cx="76" cy="10" r="4" fill="#e7a5a0"/>'
         '<path d="M74 10 L96 4 M74 12 L96 14 M74 14 L94 22" stroke="#6b7280" stroke-width="1.2"/>'
         '<rect x="-40" y="26" width="10" height="10" rx="4" fill="#e7b9b2"/><rect x="10" y="26" width="10" height="10" rx="4" fill="#e7b9b2"/>')
    return g(p, x, y, s, flip)


def bedbug(x, y, s=1, rot=0):
    legs = ''.join(f'<path d="M{sx * 14} {ly} L{sx * 30} {ly + 10}" stroke="#5a1f14" stroke-width="2.5" stroke-linecap="round"/>' for sx in (-1, 1) for ly in (-6, 4, 14))
    body = ('<ellipse cx="0" cy="8" rx="22" ry="26" fill="#9b3a26"/><ellipse cx="0" cy="-20" rx="10" ry="7" fill="#7a2a1a"/>'
            '<path d="M-18 0 L18 0 M-20 10 L20 10 M-18 20 L18 20" stroke="#7a2a1a" stroke-width="1.6"/>'
            '<path d="M-4 -26 L-10 -40 M4 -26 L10 -40" stroke="#5a1f14" stroke-width="2"/>')
    return g(legs + body, x, y, s, rot=rot)


def ant(x, y, s=1, rot=0):
    legs = ''.join(f'<path d="M0 {ly} L{sx * 16} {ly + 8}" stroke="#1f2937" stroke-width="2" stroke-linecap="round"/>' for sx in (-1, 1) for ly in (-2, 4, 10))
    return g(legs + '<circle cx="0" cy="-10" r="6" fill="#1f2937"/><circle cx="0" cy="3" r="5" fill="#1f2937"/><ellipse cx="0" cy="18" rx="7" ry="9" fill="#1f2937"/>', x, y, s, rot=rot)


# ---------------------------------------------------------------- buildings and props

def house(x, y, s=1, wall=CREAM):
    """Bengaluru-style home with tiled roof, base at (0,0), ~ 360 wide."""
    p = (f'<rect x="-170" y="-170" width="340" height="170" fill="{wall}"/>'
         f'<path d="M-200 -168 L0 -270 L200 -168 Z" fill="{ROOF}"/><path d="M-200 -168 L200 -168" stroke="#8f3f28" stroke-width="8"/>'
         + ''.join(f'<path d="M{-180 + i * 30} -170 L{-120 + i * 20} -230" stroke="#a24a30" stroke-width="2" opacity=".5"/>' for i in range(10)) +
         f'<rect x="-40" y="-110" width="80" height="110" rx="4" fill="url(#wood)"/><circle cx="26" cy="-56" r="4" fill="#f5d48a"/>'
         f'<rect x="-140" y="-130" width="70" height="60" fill="#cfe1f2" stroke="#fff" stroke-width="6"/>'
         f'<rect x="70" y="-130" width="70" height="60" fill="#cfe1f2" stroke="#fff" stroke-width="6"/>'
         f'<rect x="-190" y="-6" width="380" height="12" fill="#d9cbb5"/>')
    return g(p, x, y, s)


def tower(x, y, w=110, h=300, color='#e7ecf3', win='#b7cbe1'):
    rows = int((h - 30) / 34)
    wins = ''.join(f'<rect x="{x - w / 2 + 14 + c * 28:.0f}" y="{y - h + 20 + r * 34}" width="16" height="20" rx="2" fill="{win}"/>'
                   for r in range(rows) for c in range(int((w - 20) / 28)))
    return f'<rect x="{x - w / 2:.0f}" y="{y - h}" width="{w}" height="{h}" fill="{color}"/>' + wins


def office(x, y, s=1):
    p = ('<rect x="-150" y="-280" width="300" height="280" fill="url(#glass)"/>'
         + ''.join(f'<path d="M{-150 + i * 50} -280 L{-150 + i * 50} 0" stroke="#e5eef8" stroke-width="3"/>' for i in range(1, 6))
         + ''.join(f'<path d="M-150 {-280 + j * 46} L150 {-280 + j * 46}" stroke="#e5eef8" stroke-width="3"/>' for j in range(1, 6))
         + f'<rect x="-40" y="-60" width="80" height="60" fill="{NAVY}"/><rect x="-170" y="-290" width="340" height="14" fill="{NAVY}"/>')
    return g(p, x, y, s)


def storefront(x, y, s=1):
    stripes = ''.join(f'<path d="M{-160 + i * 40} -200 L{-140 + i * 40} -150 L{-120 + i * 40} -200 Z" fill="{ORANGE if i % 2 == 0 else "#fff"}"/>' for i in range(8))
    p = (f'<rect x="-160" y="-260" width="320" height="260" fill="{WALL}"/><rect x="-170" y="-280" width="340" height="40" fill="{NAVY}"/>'
         f'<text x="0" y="-252" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#fff">RESTAURANT</text>'
         f'<rect x="-160" y="-210" width="320" height="12" fill="{ORANGE}"/>{stripes}'
         '<rect x="-130" y="-130" width="120" height="100" fill="#cfe1f2" stroke="#fff" stroke-width="6"/>'
         '<rect x="30" y="-140" width="90" height="140" fill="url(#wood)"/>')
    return g(p, x, y, s)


def warehouse(x, y, s=1):
    p = ('<path d="M-200 0 L-200 -170 L0 -230 L200 -170 L200 0 Z" fill="#d7dde6"/>'
         '<path d="M-200 -170 L0 -230 L200 -170" stroke="#9aa6b5" stroke-width="10" fill="none"/>'
         + ''.join(f'<path d="M-110 {-110 + i * 14} L110 {-110 + i * 14}" stroke="#9aa6b5" stroke-width="3"/>' for i in range(8))
         + '<rect x="-120" y="-120" width="240" height="120" fill="none" stroke="#6b7a8c" stroke-width="6"/>'
         f'<rect x="-170" y="-60" width="40" height="40" fill="url(#wood)"/><rect x="130" y="-60" width="40" height="40" fill="url(#wood)"/>')
    return g(p, x, y, s)


def car(x, y, s=1):
    p = (f'<path d="M-170 -30 C-170 -60 -150 -70 -110 -74 L-70 -120 C-60 -130 60 -130 80 -118 L130 -76 C160 -72 175 -60 175 -30 L175 -10 L-170 -10 Z" fill="{NAVY2}"/>'
         '<path d="M-60 -112 L-12 -112 L-12 -78 L-98 -78 Z M0 -112 L66 -112 L104 -78 L0 -78 Z" fill="#cfe1f2"/>'
         '<circle cx="-100" cy="-10" r="30" fill="#1f2937"/><circle cx="-100" cy="-10" r="13" fill="#9ca3af"/>'
         '<circle cx="110" cy="-10" r="30" fill="#1f2937"/><circle cx="110" cy="-10" r="13" fill="#9ca3af"/>'
         f'<rect x="150" y="-56" width="22" height="10" rx="4" fill="{ORANGE}"/>')
    return g(p, x, y, s)


def bed(x, y, s=1):
    p = ('<rect x="-200" y="-150" width="30" height="150" rx="6" fill="url(#wood)"/><rect x="170" y="-90" width="24" height="90" rx="6" fill="url(#wood)"/>'
         '<rect x="-180" y="-90" width="370" height="50" rx="10" fill="#f8fafc" stroke="#e2e8f0" stroke-width="3"/>'
         '<rect x="-170" y="-120" width="90" height="34" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="3"/>'
         f'<path d="M-60 -92 L190 -92 L190 -50 L-60 -50 Z" fill="#d6e4f5"/><rect x="-180" y="-40" width="370" height="16" fill="#c08a5a"/>')
    return g(p, x, y, s)


def kitchen(x, y, s=1):
    p = ('<rect x="-260" y="-150" width="520" height="150" fill="#e8d3b6"/>'
         + ''.join(f'<rect x="{-250 + i * 104}" y="-140" width="96" height="130" rx="4" fill="#f3e3cc" stroke="#d8bf9c" stroke-width="3"/>'
                   f'<rect x="{-212 + i * 104}" y="-90" width="22" height="5" rx="2" fill="#9ca3af"/>' for i in range(5)) +
         '<rect x="-270" y="-170" width="540" height="22" rx="4" fill="#3f3f46"/>'
         '<rect x="-260" y="-400" width="200" height="120" rx="4" fill="#f3e3cc" stroke="#d8bf9c" stroke-width="3"/>'
         '<rect x="70" y="-400" width="190" height="120" rx="4" fill="#f3e3cc" stroke="#d8bf9c" stroke-width="3"/>'
         f'<rect x="-30" y="-200" width="60" height="30" rx="6" fill="{ORANGE}"/><circle cx="160" cy="-188" r="18" fill="#c9a227"/>')
    return g(p, x, y, s)


def bait_station(x, y, s=1):
    return g('<rect x="-50" y="-44" width="100" height="44" rx="10" fill="#1f2937"/><rect x="-14" y="-24" width="28" height="18" rx="4" fill="#111"/>'
             f'<rect x="-40" y="-40" width="80" height="10" rx="4" fill="{GREEN}"/>', x, y, s)


def lens(x, y, r, content):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" stroke="{ORANGE}" stroke-width="6"/>'
            f'<clipPath id="c{x}{y}"><circle cx="{x}" cy="{y}" r="{r - 4}"/></clipPath><g clip-path="url(#c{x}{y})">{content}</g>')


def badge(x, y, text, s=1):
    w = 46 + len(text) * 8.6
    return g(f'<rect x="0" y="-22" width="{w:.0f}" height="36" rx="18" fill="{NAVY}"/>'
             f'<circle cx="18" cy="-4" r="9" fill="{GREEN}"/><path d="M13 -4 L17 0 L23 -9" stroke="#fff" stroke-width="2.5" fill="none"/>'
             f'<text x="34" y="2" font-family="Arial, sans-serif" font-size="15" font-weight="700" fill="#fff">{text}</text>', x, y, s)


# ---------------------------------------------------------------- scenes

W, H = 640, 400


def card(title, body, bg=None):
    return svg(W, H, title, body, bg)


def scene_cockroach():
    return card('Technician applying cockroach gel in a kitchen',
                kitchen(320, 400, .82) + ground(W, H, 380, '#d8c6ab') + technician(430, 392, .9, tool='syringe', flip=True)
                + cockroach(140, 300, .7, 30) + cockroach(250, 345, .55, -20) + lens(120, 120, 70, cockroach(120, 128, 1.15, 15)))


def scene_termite():
    wood = ('<rect x="40" y="40" width="250" height="340" fill="url(#wood)"/>'
            + ''.join(f'<path d="M{60 + i * 46} 60 C{70 + i * 46} 150 {50 + i * 46} 250 {66 + i * 46} 370" stroke="#8a5a2e" stroke-width="3" fill="none" opacity=".6"/>' for i in range(5))
            + '<path d="M120 380 C130 300 110 250 140 190 C160 150 150 120 170 80" stroke="#9a6a3a" stroke-width="16" fill="none" stroke-linecap="round" opacity=".85"/>')
    return card('Anti-termite drill-fill-seal treatment along a wall',
                '<rect width="640" height="400" fill="#efe6d8"/>' + wood + ground(W, H, 380, '#d8c6ab')
                + technician(450, 392, .9, tool='drill', flip=True) + termite(180, 250, 1.3, 20) + termite(220, 320, 1.1, -30) + termite(110, 160, 1, 60)
                + lens(560, 90, 60, termite(560, 92, 2.4, 25)))


def scene_mosquito():
    return card('Outdoor mosquito fogging in a garden',
                '<rect width="640" height="400" fill="url(#sky)"/>' + palm(80, 380, .9) + palm(580, 380, .75)
                + ground(W, H, 360, '#b9d3a8') + plant(560, 362, .9) + technician(230, 376, .92, tool='fogger', mask=True)
                + mist(370, 220, 22, 200, 3) + mosquito(450, 120, 1.2, 10) + mosquito(540, 200, .9, -20) + mosquito(380, 90, .8, 30))


def scene_rodent():
    return card('Tamper-proof rodent bait station near a wall',
                '<rect width="640" height="400" fill="#edf1f6"/>' + '<rect x="0" y="290" width="640" height="110" fill="#d9cbb5"/>'
                + '<rect x="0" y="282" width="640" height="10" fill="#fff"/>' + bait_station(170, 330, 1.5) + rat(430, 320, 1.05)
                + technician(580, 392, .62, tool='clipboard', pose='spray', flip=True) + shield(70, 90, 1.1, GREEN))


def scene_bedbug():
    return card('Bed bug treatment of a bed and mattress',
                '<rect width="640" height="400" fill="#f1ece6"/>' + ground(W, H, 360, '#d8c6ab') + bed(260, 360, .95)
                + technician(540, 372, .86, tool='sprayer', flip=True) + mist(410, 230, 12, 80, 5)
                + bedbug(150, 280, .55, 20) + bedbug(220, 300, .45, -30) + lens(110, 100, 62, bedbug(110, 104, 1.5, 10)))


def scene_general():
    return card('Pest control technician protecting a family home',
                '<rect width="640" height="400" fill="url(#sky)"/>' + palm(70, 370, .8) + house(300, 360, .9)
                + ground(W, H, 360, '#b9d3a8') + technician(520, 372, .9, tool='sprayer', flip=True) + mist(410, 230, 12, 60, 2)
                + ant(150, 384, .8, 90) + ant(190, 388, .8, 80) + shield(560, 70, .9))


def scene_apartment():
    return card('Apartment complex and society common-area pest control',
                '<rect width="640" height="400" fill="url(#sky)"/>' + tower(150, 380, 130, 320) + tower(300, 380, 120, 260, '#f2e6d6', '#c9b79f')
                + tower(450, 380, 130, 340) + ground(W, H, 370, '#b9d3a8') + plant(60, 372, .7) + technician(560, 384, .8, tool='sprayer', flip=True)
                + badge(30, 50, 'Common areas'))


def scene_office():
    return card('Office building pest management',
                '<rect width="640" height="400" fill="url(#sky)"/>' + office(250, 380, .95) + ground(W, H, 370, '#cfd8e3')
                + plant(80, 372, .7) + technician(500, 384, .86, tool='clipboard') + badge(400, 60, 'Scheduled visits'))


def scene_restaurant():
    return card('Restaurant and commercial kitchen pest management',
                '<rect width="640" height="400" fill="url(#sky)"/>' + storefront(250, 380, .95) + ground(W, H, 370, '#d8c6ab')
                + technician(520, 384, .86, tool='sprayer', flip=True) + mist(410, 240, 10, 60, 4) + badge(380, 60, 'Audit-ready reports'))


def scene_warehouse():
    return card('Anti-termite treatment for a warehouse',
                '<rect width="640" height="400" fill="url(#sky)"/>' + warehouse(260, 370, 1) + ground(W, H, 370, '#cfd8e3')
                + technician(540, 384, .86, tool='drill', flip=True) + termite(120, 384, 1, 90) + termite(160, 388, .9, 80))


def scene_disinfection():
    sparkles = ''.join(g(f'<path d="M0 -14 L4 -4 L14 0 L4 4 L0 14 L-4 4 L-14 0 L-4 -4 Z" fill="{c}"/>', px, py, sc)
                       for px, py, sc, c in ((420, 90, 1.2, ORANGE), (520, 150, .9, GREEN), (470, 220, .8, '#7fb2e5'), (580, 80, .7, ORANGE)))
    return card('Disinfection fogging of an office space',
                '<rect width="640" height="400" fill="#eef4f8"/>' + ground(W, H, 360, '#cfd8e3') + '<rect x="380" y="250" width="220" height="16" rx="4" fill="#9aa6b5"/>'
                + '<rect x="400" y="266" width="10" height="94" fill="#9aa6b5"/><rect x="570" y="266" width="10" height="94" fill="#9aa6b5"/>'
                + technician(200, 372, .92, tool='fogger', mask=True, suit='#f4f6f8') + mist(330, 230, 26, 230, 7) + sparkles)


def scene_vehicle():
    return card('Vehicle interior pest control',
                '<rect width="640" height="400" fill="url(#sky)"/>' + ground(W, H, 350, '#cfd8e3') + car(270, 350, 1)
                + technician(540, 362, .82, tool='sprayer', flip=True) + cockroach(120, 380, .4, 80) + shield(70, 70, .9, GREEN))


def hero():
    w, h = 1200, 900
    skyline = (tower(780, 620, 120, 330, '#d6e0ec', '#b8cadd') + tower(900, 620, 100, 260, '#e2e8f0', '#bfcfdf')
               + tower(1010, 620, 130, 380, '#d6e0ec', '#b8cadd') + tower(1130, 620, 110, 300, '#e2e8f0', '#bfcfdf')
               # a domed civic building silhouette, nod to Bengaluru's skyline
               + '<path d="M460 620 L460 500 L700 500 L700 620 Z" fill="#dfe6ef"/><path d="M520 500 C520 430 640 430 640 500 Z" fill="#d1dbe8"/>'
               + '<rect x="574" y="410" width="12" height="30" fill="#c3cfde"/>'
               + ''.join(f'<rect x="{476 + i * 32}" y="530" width="14" height="70" fill="#c9d4e2"/>' for i in range(7)))
    body = ('<rect width="1200" height="900" fill="url(#sky)"/>' + skyline
            + '<path d="M0 640 C300 600 900 600 1200 640 L1200 900 L0 900 Z" fill="#bcd6a9"/>'
            + palm(150, 700, 1.3) + palm(1100, 720, 1.1) + house(560, 760, 1.25)
            + '<path d="M0 760 L1200 760 L1200 900 L0 900 Z" fill="#cfe0bd"/><path d="M360 900 C470 820 650 820 760 900" fill="#e8dcc6"/>'
            + plant(230, 770, 1.1) + plant(980, 770, 1) + technician(905, 812, 1.6, tool='sprayer', flip=True, mask=True)
            + mist(600, 540, 24, 170, 9) + shield(1080, 130, 1.6))
    return svg(w, h, 'Pest control technician treating a Bengaluru home', body)


def team():
    w, h = 1000, 760
    body = ('<rect width="1000" height="760" fill="url(#sky)"/>' + palm(110, 640, 1.2) + palm(900, 650, 1) + house(500, 620, 1.2)
            + '<rect x="0" y="620" width="1000" height="140" fill="#cfe0bd"/>'
            + technician(330, 720, 1.25, pose='stand') + technician(500, 730, 1.32, pose='stand', tool='none')
            + technician(670, 720, 1.25, pose='stand', flip=True) + shield(880, 110, 1.3, GREEN))
    return svg(w, h, 'Our trained pest control team', body)


def blog(kind):
    if kind == 'cockroach':
        b = kitchen(320, 400, .82) + cockroach(250, 300, .7, 20) + cockroach(380, 330, .55, -40) + cockroach(170, 345, .5, 60)
        t = 'Kitchen with cockroaches'
    elif kind == 'mosquito':
        b = ('<rect width="640" height="400" fill="#dbe7f3"/>' + ''.join(f'<circle cx="{(i * 97) % 640}" cy="{(i * 53) % 400}" r="{2 + i % 3}" fill="#9fb9d4"/>' for i in range(40))
             + '<ellipse cx="320" cy="360" rx="200" ry="22" fill="#9fc2e6" opacity=".7"/>' + mosquito(320, 190, 3, 5) + mosquito(130, 110, 1.2, -20) + mosquito(520, 120, 1.4, 25))
        t = 'Mosquito over standing water'
    elif kind == 'termite':
        b = ('<rect width="640" height="400" fill="url(#wood)"/>' + ''.join(f'<path d="M0 {40 + i * 52} C200 {30 + i * 52} 420 {60 + i * 52} 640 {40 + i * 52}" stroke="#8a5a2e" stroke-width="4" fill="none" opacity=".5"/>' for i in range(8))
             + termite(320, 200, 3, 30) + termite(150, 280, 1.4, -20) + termite(500, 120, 1.2, 60))
        t = 'Termites on damaged wood'
    elif kind == 'rodent':
        b = ('<rect width="640" height="400" fill="#edf1f6"/>' + '<rect x="0" y="300" width="640" height="100" fill="#d9cbb5"/>'
             + '<rect x="420" y="40" width="160" height="270" fill="#fff" stroke="#d1d5db" stroke-width="6"/>'
             + '<path d="M420 310 C430 290 470 290 480 310 Z" fill="#374151"/>' + rat(250, 320, 1.2))
        t = 'Rat near a door gap'
    elif kind == 'monsoon':
        b = ('<rect width="640" height="400" fill="#c9d8e8"/>' + ''.join(f'<path d="M{(i * 61) % 640} {(i * 37) % 300} l-8 24" stroke="#7d9cc0" stroke-width="3"/>' for i in range(60))
             + house(320, 380, .85) + mosquito(520, 120, 1.3, 10))
        t = 'Monsoon rain over a home'
    else:
        b = ('<rect width="640" height="400" fill="#f5efe6"/>' + plant(150, 330, 1.4) + plant(500, 330, 1.2)
             + '<rect x="250" y="250" width="140" height="80" rx="10" fill="#e5e7eb"/><rect x="300" y="220" width="40" height="30" fill="#cbd5e1"/>'
             + shield(320, 130, 1.4, GREEN))
        t = 'Clean, pest-free home'
    return svg(640, 400, t, b)


FILES = {
    'hero-home.svg': hero,
    'team.svg': team,
    'services/cockroach-control.svg': scene_cockroach,
    'services/termite-treatment.svg': scene_termite,
    'services/commercial-termite-treatment.svg': scene_warehouse,
    'services/mosquito-control.svg': scene_mosquito,
    'services/rodent-control.svg': scene_rodent,
    'services/bed-bug-treatment.svg': scene_bedbug,
    'services/general-pest-control.svg': scene_general,
    'services/apartment-society-pest-control.svg': scene_apartment,
    'services/commercial-pest-management.svg': scene_office,
    'services/restaurant-pest-management.svg': scene_restaurant,
    'services/disinfection-sanitisation.svg': scene_disinfection,
    'services/vehicle-pest-control.svg': scene_vehicle,
    'blog/cockroach.svg': lambda: blog('cockroach'),
    'blog/mosquito.svg': lambda: blog('mosquito'),
    'blog/termite.svg': lambda: blog('termite'),
    'blog/rodent.svg': lambda: blog('rodent'),
    'blog/monsoon.svg': lambda: blog('monsoon'),
    'blog/general.svg': lambda: blog('general'),
}

if __name__ == '__main__':
    for name, fn in FILES.items():
        path = os.path.join(OUT, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w') as f:
            f.write(fn())
    total = sum(os.path.getsize(os.path.join(OUT, n)) for n in FILES)
    print(f'{len(FILES)} illustrations, {total / 1024:.0f} KB total')
