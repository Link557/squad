# Regenerates Squad's icon sources: python3 generate-icon.py [out_dir]
# then: rsvg-convert -w 1024 mac-icon.svg -o mac-icon-1024.png
import math, sys
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
ORANGE, BLUE, EYE = "#EE7D48", "#0062F8", "#2C221F"

orange = ("M197 390H588A30 30 0 0 1 618 420V551"
  "A12.6 12.6 0 0 0 638.2 561A74 74 0 1 1 638.2 679A12.6 12.6 0 0 0 618 689"
  "V825A30 30 0 0 1 588 855H461.5A8 8 0 0 1 454.4 843.2A73 73 0 1 0 325.6 843.2"
  "A8 8 0 0 1 318.5 855H197A30 30 0 0 1 167 825V420A30 30 0 0 1 197 390Z")
blue = ("M661 390H743.1A14 14 0 0 0 755.6 369.6A87 87 0 1 1 910.4 369.6A14 14 0 0 0 922.9 390"
  "H1057A30 30 0 0 1 1087 420V825A30 30 0 0 1 1057 855H922.9A14 14 0 0 0 910.4 875.4"
  "A87 87 0 1 1 755.6 875.4A14 14 0 0 0 743.1 855H661A30 30 0 0 1 631 825V689"
  "A86.5 86.5 0 1 0 631 551V420A30 30 0 0 1 661 390Z")

def art(prompt="#FFFFFF"):
  return f'''<g class="piece-orange"><path fill="{ORANGE}" d="{orange}"/>
<rect x="284" y="556" width="57" height="73" rx="10" fill="{EYE}"/>
<rect x="464" y="556" width="57" height="73" rx="10" fill="{EYE}"/></g>
<g class="piece-blue"><path fill="{BLUE}" d="{blue}"/>
<path d="M824 548L890 591L824 634M926 639H1001" fill="none" stroke="{prompt}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/></g>'''

# Art only, tight box (for splash and docs).
open(f"{OUT}/logo.svg","w").write(
  f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="167 243 920 759">\n{art()}\n</svg>\n')

# macOS icon: 824 squircle body on a 1024 canvas, art centered at 600px wide.
def squircle(cx, cy, half, n=5.0, steps=720):
  pts=[]
  for i in range(steps):
    t=2*math.pi*i/steps; c,s=math.cos(t),math.sin(t)
    x=cx+half*math.copysign(abs(c)**(2/n),c); y=cy+half*math.copysign(abs(s)**(2/n),s)
    pts.append(f"{x:.2f} {y:.2f}")
  return "M"+"L".join(pts)+"Z"
def continuous_rect(x, y, w, h, r):
  # Apple continuous-corner rounded rect (cubic approximation of the squircle corner).
  a,b,c,d,e,f,g = 1.52866*r, 1.08849*r, 0.86840*r, 0.63149*r, 0.07491*r, 0.37282*r, 0.16906*r
  h2 = 0.02013*r
  R, B = x+w, y+h
  p = [f"M{x+a:.2f} {y:.2f}", f"H{R-a:.2f}",
    f"C{R-b:.2f} {y:.2f} {R-c:.2f} {y+h2:.2f} {R-d:.2f} {y+e:.2f}",
    f"C{R-f:.2f} {y+g:.2f} {R-g:.2f} {y+f:.2f} {R-e:.2f} {y+d:.2f}",
    f"C{R-h2:.2f} {y+c:.2f} {R:.2f} {y+b:.2f} {R:.2f} {y+a:.2f}", f"V{B-a:.2f}",
    f"C{R:.2f} {B-b:.2f} {R-h2:.2f} {B-c:.2f} {R-e:.2f} {B-d:.2f}",
    f"C{R-g:.2f} {B-f:.2f} {R-f:.2f} {B-g:.2f} {R-d:.2f} {B-e:.2f}",
    f"C{R-c:.2f} {B-h2:.2f} {R-b:.2f} {B:.2f} {R-a:.2f} {B:.2f}", f"H{x+a:.2f}",
    f"C{x+b:.2f} {B:.2f} {x+c:.2f} {B-h2:.2f} {x+d:.2f} {B-e:.2f}",
    f"C{x+f:.2f} {B-g:.2f} {x+g:.2f} {B-f:.2f} {x+e:.2f} {B-d:.2f}",
    f"C{x+h2:.2f} {B-c:.2f} {x:.2f} {B-b:.2f} {x:.2f} {B-a:.2f}", f"V{y+a:.2f}",
    f"C{x:.2f} {y+b:.2f} {x+h2:.2f} {y+c:.2f} {x+e:.2f} {y+d:.2f}",
    f"C{x+g:.2f} {y+f:.2f} {x+f:.2f} {y+g:.2f} {x+d:.2f} {y+e:.2f}",
    f"C{x+c:.2f} {y+h2:.2f} {x+b:.2f} {y:.2f} {x+a:.2f} {y:.2f}", "Z"]
  return "".join(p)
body = continuous_rect(100, 100, 824, 824, 185.4/1.52866*1.2)
scale = 600/920
tx = 512 - (167+460)*scale; ty = 512 - (243+379.5)*scale
icon = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%">
<feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity="0.28"/></filter></defs>
<path d="{body}" fill="#FFFFFF" filter="url(#s)"/>
<path d="{body}" fill="none" stroke="#000" stroke-opacity="0.08" stroke-width="2"/>
<g transform="translate({tx:.3f} {ty:.3f}) scale({scale:.5f})">{art()}</g>
</svg>
'''
open(f"{OUT}/mac-icon.svg","w").write(icon)
