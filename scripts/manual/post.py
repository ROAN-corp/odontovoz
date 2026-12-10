# Uso: post.py mapa  PDF   -> imprime JSON {id: página(1..)}
#      post.py final ENTRADA SALIDA -> links con destino de página explícito y pie "Página X de N"
import sys, json, io, pypdf
from pypdf.generic import NameObject, ArrayObject, NumberObject, FloatObject
from reportlab.pdfgen import canvas
modo = sys.argv[1]
r = pypdf.PdfReader(sys.argv[2])
dest = {k: r.get_destination_page_number(v) for k, v in r.named_destinations.items()}
if modo == 'mapa':
    print(json.dumps({k.lstrip('/'): v + 1 for k, v in dest.items()})); sys.exit()
w = pypdf.PdfWriter(clone_from=r)
n = len(w.pages)
for i, pg in enumerate(w.pages):
    for a in (pg.get('/Annots') or []):
        a = a.get_object()
        d = a.get('/Dest')
        if d is not None and str(d) in dest:
            p = w.pages[dest[str(d)]]
            a[NameObject('/Dest')] = ArrayObject([p.indirect_reference, NameObject('/XYZ'), NumberObject(0), FloatObject(float(p.mediabox.height)), NumberObject(0)])
    if i == 0: continue
    buf = io.BytesIO(); c = canvas.Canvas(buf, pagesize=(float(pg.mediabox.width), float(pg.mediabox.height)))
    c.setFont('Helvetica-Bold', 10); c.setFillColorRGB(.1, .4, .55)
    c.drawCentredString(float(pg.mediabox.width) / 2, 28, 'Página %d de %d' % (i + 1, n))
    c.setFont('Helvetica', 8); c.setFillColorRGB(.45, .45, .45)
    c.drawString(51, 28, 'OdontoVoz · Manual de uso'); c.save(); buf.seek(0)
    pg.merge_page(pypdf.PdfReader(buf).pages[0])
w.write(sys.argv[3])
