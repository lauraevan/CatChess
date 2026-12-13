# Tidies the background-removed head cutouts in art/heads/*.png into art/heads/*_clean.png:
# masks out stray bits (Nora's back, the second cat beside Eric), fades the neck so it blends into the Hydra,
# and trims to the visible area.
from PIL import Image, ImageDraw
erase={
 'nora':[[(300,0),(850,0),(860,40),(700,170),(650,215),(500,235),(350,225),(320,170)]],
 'eric':[[(0,0),(95,0),(125,170),(150,330),(140,420),(118,520),(106,620),(108,720),(120,800),(140,880),(0,900)]],
 'lance':[],
}
FADE={'lance':0.4,'nora':0.24,'eric':0.24}
for n,polys in erase.items():
    im=Image.open(f'art/heads/{n}.png').convert('RGBA'); a=im.getchannel('A')
    d=ImageDraw.Draw(a)
    if polys:
        from PIL import ImageFilter, ImageChops as IC
        er=Image.new('L',im.size,255); ed=ImageDraw.Draw(er)
        for p in polys: ed.polygon(p,fill=0)
        a=IC.multiply(a,er.filter(ImageFilter.GaussianBlur(3)))
    bbox=a.getbbox(); h=bbox[3]-bbox[1]
    # fade the bottom 22% so the cat's chest melts into the serpent neck
    fade=Image.new('L',im.size,255); fd=ImageDraw.Draw(fade)
    start=bbox[3]-int(h*FADE.get(n,0.22))
    for y in range(start,im.height):
        fd.line([(0,y),(im.width,y)],fill=max(0,int(255*(1-(y-start)/(bbox[3]-start)))))
    from PIL import ImageChops
    a=ImageChops.multiply(a,fade); im.putalpha(a)
    im.crop(a.getbbox()).save(f'art/heads/{n}_clean.png')
    print(n,a.getbbox())
