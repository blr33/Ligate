import math, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
OUT = sys.argv[1]
NAVY, CORAL, AMBER, TEAL, WHITE = "#16213E", "#FF6B57", "#FFB627", "#22C3A6", "#FFFFFF"
C, R, W = 256, 150, 34   # ring centre, radius, stroke width

def pt(a, r=R):  # angle in degrees, 0 = 12 o'clock, clockwise
    t = math.radians(a - 90); return C + r*math.cos(t), C + r*math.sin(t)

def arc(a0, a1, color, r=R, w=W):
    x0, y0 = pt(a0, r); x1, y1 = pt(a1, r); large = 1 if (a1 - a0) % 360 > 180 else 0
    return (f'<path d="M{x0:.1f} {y0:.1f} A{r} {r} 0 {large} 1 {x1:.1f} {y1:.1f}" fill="none" '
            f'stroke="{color}" stroke-width="{w}"/>')

SILVER = "#E2E6ED"           # the tile behind the plasmid


def arrow_arc(a0, a1, r, w, head, flare, color):
    """
    One closed path for a feature arrow on a circular map, drawn the way
    Benchling and published plasmid maps draw them: a band of constant width
    from a0 to a1, ending in a triangular head whose base flares a little
    wider than the band and whose tip sits on the centre line of the band.
    Angles run clockwise, 0 at 12 o'clock.
    """
    neck = a1 - head
    ro, ri = r + w / 2, r - w / 2
    big = 1 if (neck - a0) % 360 > 180 else 0
    p = lambda a, rr: "%.1f %.1f" % pt(a, rr)
    return (
        f'<path d="M{p(a0, ro)} '
        f'A{ro} {ro} 0 {big} 1 {p(neck, ro)} '
        f'L{p(neck, r + flare)} L{p(a1, r)} L{p(neck, r - flare)} '
        f'L{p(neck, ri)} '
        f'A{ri} {ri} 0 {big} 0 {p(a0, ri)} Z" fill="{color}"/>'
    )


def mark(x0=0, y0=0, s=1.0):
    """A navy plasmid on a silver tile: one feature arrow round a ring."""
    g = [f'<g transform="translate({x0} {y0}) scale({s})">',
         f'<rect width="512" height="512" rx="116" fill="{SILVER}"/>']
    g.append(arrow_arc(44, 352, R, W, head=26, flare=W * 0.92, color=NAVY))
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

# Both lockups now sit on a navy card with white lettering, so the wordmark
# reads the same against GitHub's light and dark page backgrounds. The suffixed
# file is kept so existing links to it keep working.
for suffix, ink in (("", WHITE), ("-dark", WHITE)):
    p, idot, end = word("lıgate", 150, 92, 84, ink)
    width = int(end) + 24
    open(f"{OUT}/ligate-logo{suffix}.svg", "w").write(
      f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 128" width="{width}" height="128">\n'
      f'<rect width="{width}" height="128" rx="26" fill="{NAVY}"/>\n'
      f'{mark(8,8,112/512)}\n{p}\n<circle cx="{idot:.1f}" cy="{92-84*0.70:.1f}" r="{84*0.075:.1f}" fill="{CORAL}"/>\n</svg>\n')
