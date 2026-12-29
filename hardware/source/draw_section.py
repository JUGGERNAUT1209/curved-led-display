"""Draw the cut-through picture used in the viewer and the docs (viewer/clamp_section.svg), from the real outlines."""
import math, os
import build_clamp as b
here = os.path.dirname(os.path.abspath(__file__))
def path(pts, k=1): return "M" + "L".join(f"{y * k:.2f} {-z * k:.2f}" for y, z in pts) + "Z"      # front on the left, up is up
strip = "".join(f'<path d="{path(b.rect(t, -5, 5, b.R_S + .05, b.R_S + .55))}" fill="#c99a3a"/><path d="{path(b.rect(t, -2.5, 2.5, b.R_S + .6, b.R_S + 2.2))}" fill="#fff3c4" stroke="#8a7a40" stroke-width=".15"/>' for t in b.STRIP_T)
sp = [[-46.1, 89.7], [-46.1, 105.3], [-53.1, 105.3], [-53.1, 89.7]]
rib = f'<path d="{path(b.rib_outline())}" fill="#aeb4bf"/>'
base = f'<path d="{path(b.section())}" fill="#3d424b"/>'
spl = f'<path d="{path(sp)}" fill="#7b8494"/><path d="{path(b.mirror(sp))}" fill="#7b8494"/>'
fitted = f'<path d="{path(b.panel(b.R_FACE))}" fill="#fff" stroke="#d6246e" stroke-width=".35"/>'
dy = -b.R_FACE + b.R_REST
loose = f'<path d="{path([[y + dy - 34, z] for y, z in b.panel(b.R_REST)])}" fill="none" stroke="#d6246e" stroke-width=".7" stroke-dasharray="2.4 1.6"/>'
block = [[-62.5, 110], [-56.5, 99], [-49.5, 99], [-49.5, 107], [-51, 110]]
y = b.EDGE_Y; screw = [[y - 1.5, 113.6], [y - 2.9, 113.6], [y - 2.9, 115.8], [y + 2.9, 115.8], [y + 2.9, 113.6], [y + 1.5, 113.6], [y + 1.5, 103.6], [y - 1.5, 103.6]]
blocks = "".join(f'<path d="{path(q)}" fill="#3d424b"/>' for q in (block, b.mirror(block)))
screws = "".join(f'<path d="{path(q)}" fill="#e08a1e"/>' for q in (screw, b.mirror(screw)))
all_ = rib + base + strip + blocks
def label(x, y, t, a="start", s=8): return f'<text x="{x}" y="{y}" font-size="{s}" text-anchor="{a}">{t}</text>'
def lead(x1, y1, x2, y2): return f'<path d="M{x1} {y1}L{x2} {y2}" stroke="#16181c" stroke-width=".35" fill="none"/>'
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-190 -158 400 316" font-family="Archivo,Segoe UI,Arial,sans-serif" fill="#16181c">
<title>Cut through the display, with a close-up of the top clamp</title><rect x="-190" y="-158" width="400" height="316" fill="#fbfaf7"/>
{loose}{all_}{fitted}{screws}
{label(-184, -143, "Dashed: the diffuser as printed, curled tighter")}{label(-184, -132, "Solid: sprung over the base, still gripping")}
{lead(-80, -68, -52, -46)}{label(-51, -42, "Rib")}
{lead(-111, 0, -72, 0)}{label(-70, 3, "LED strip in clips")}
{lead(-60, 97, -44, 78)}{label(-43, 76, "Base")}
<clipPath id="c"><rect x="15" y="-119" width="190" height="190" rx="6"/></clipPath><rect x="15" y="-119" width="190" height="190" rx="6" fill="#fff"/>
<g clip-path="url(#c)"><g transform="translate(369.8 523.6) scale(5.4)">{all_}{fitted}{screws}</g></g><rect x="15" y="-119" width="190" height="190" rx="6" fill="none" stroke="#16181c" stroke-width=".7"/>
<rect x="-65.7" y="-119" width="35.2" height="35.2" fill="none" stroke="#16181c" stroke-width=".5"/>{lead(-30.5, -101, 15, -101)}
{label(110, 86, "The hook holds the panel by itself.", "middle")}{label(110, 97, "An M3 screw from above then locks it", "middle")}
</svg>'''
open(os.path.join(here, "..", "..", "viewer", "clamp_section.svg"), "w", encoding="utf8").write(svg); print("clamp_section.svg")
