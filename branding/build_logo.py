import math, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
OUT = sys.argv[1]
NAVY, CORAL, AMBER, TEAL, WHITE = "#16213E", "#FF6B57", "#FFB627", "#22C3A6", "#FFFFFF"
C, R, W = 256, 148, 46   # ring centre, radius, stroke width

def pt(a, r=R):  # angle in degrees, 0 = 12 o'clock, clockwise
    t = math.radians(a - 90); return C + r*math.cos(t), C + r*math.sin(t)

def arc(a0, a1, color, r=R, w=W):
    x0, y0 = pt(a0, r); x1, y1 = pt(a1, r); large = 1 if (a1 - a0) % 360 > 180 else 0
    return (f'<path d="M{x0:.1f} {y0:.1f} A{r} {r} 0 {large} 1 {x1:.1f} {y1:.1f}" fill="none" '
            f'stroke="{color}" stroke-width="{w}"/>')

SW, GAP = 21, 6                      # strand width, gap between the two strands
RO, RI = R + (SW+GAP)/2, R - (SW+GAP)/2   # outer (top) and inner (bottom) strand radii

def mark(x0=0, y0=0, s=1.0):
    g = [f'<g transform="translate({x0} {y0}) scale({s})">',
         f'<rect width="512" height="512" rx="116" fill="{NAVY}"/>']
    # backbone: outer strand stops at 346 deg, inner strand runs on to 358 deg; the
    # outer starts at 2 deg, the inner at 14 deg -> a staggered "sticky end" at 12 o'clock
    g += [arc(2, 346, TEAL, RO, SW), arc(14, 358, TEAL, RI, SW)]
    # features painted across both strands
    for a0, a1, c in [(40, 140, CORAL), (205, 250, AMBER)]:
        g += [arc(a0, a1, c, RO, SW), arc(a0, a1, c, RI, SW)]
    # coral arrowhead (feature direction, clockwise)
    o = pt(140, R + W/2 + 14); i = pt(140, R - W/2 - 14); tip = pt(156, R)
    g.append(f'<path d="M{o[0]:.1f} {o[1]:.1f} L{tip[0]:.1f} {tip[1]:.1f} L{i[0]:.1f} {i[1]:.1f} Z" fill="{CORAL}"/>')
    g.append('</g>')
    return "\n".join(g)

def word(text, x, baseline, size, fill):
    f = TTFont("/usr/share/fonts/opentype/inter/Inter-Bold.otf")
    gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f["hmtx"]
    upm = f["head"].unitsPerEm; k = size/upm; parts, pen_x, idot = [], 0, None
    for ch in text:
        gname = cmap[ord(ch)]
        if ch == "ı":
            b = BoundsPen(gs); gs[gname].draw(b); idot = x + (pen_x + (b.bounds[0]+b.bounds[2])/2)*k
        sp = SVGPathPen(gs); gs[gname].draw(TransformPen(sp, (k,0,0,-k, x+pen_x*k, baseline)))
        parts.append(sp.getCommands()); pen_x += hmtx[gname][0] - 0.02*upm
    return f'<path d="{" ".join(parts)}" fill="{fill}"/>', idot, x + pen_x*k

open(f"{OUT}/ligate-icon.svg","w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">\n{mark()}\n</svg>\n')

# Two lockups: a navy wordmark for light backgrounds and a white one for dark.
# The tile is the same in both, because it carries its own navy background.
for suffix, ink in (("", NAVY), ("-dark", WHITE)):
    p, idot, end = word("lıgate", 150, 92, 84, ink)
    open(f"{OUT}/ligate-logo{suffix}.svg", "w").write(
      f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {int(end)+24} 128" width="{int(end)+24}" height="128">\n'
      f'{mark(8,8,112/512)}\n{p}\n<circle cx="{idot:.1f}" cy="{92-84*0.70:.1f}" r="{84*0.075:.1f}" fill="{CORAL}"/>\n</svg>\n')
