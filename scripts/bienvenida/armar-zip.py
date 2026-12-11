#!/usr/bin/env python3
"""Arma el ZIP de bienvenida para mandar por WhatsApp: manual en PDF + videos tutoriales por categorías + el mensaje.
Uso: python3 scripts/bienvenida/armar-zip.py [carpeta_de_salida]   (por defecto, la carpeta actual)"""
import json, os, sys, zipfile, re
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
out = os.path.join(sys.argv[1] if len(sys.argv) > 1 else '.', 'OdontoVoz-Bienvenida.zip')
cat = json.load(open(os.path.join(R, 'scripts/tutoriales/catalogo.json'), encoding='utf-8'))
V = os.path.join(R, 'sitio/video'); BASE = 'OdontoVoz - Bienvenida'
limpio = lambda s: re.sub(r'[\\/:*?"<>|]', '', s).strip()
msg = open(os.path.join(os.path.dirname(__file__), 'mensaje.txt'), encoding='utf-8').read()
leeme = open(os.path.join(os.path.dirname(__file__), 'leeme.txt'), encoding='utf-8').read()
n = 0
with zipfile.ZipFile(out, 'w', zipfile.ZIP_STORED) as z:   # los mp4 y el pdf ya están comprimidos
    z.writestr(BASE + '/LEEME.txt', leeme)
    z.writestr(BASE + '/Mensaje para mandar por WhatsApp.txt', msg)
    z.write(os.path.join(R, 'docs/manual/OdontoVoz-Manual.pdf'), BASE + '/1 - Manual de uso/OdontoVoz - Manual de uso.pdf')
    for ci, c in enumerate(cat, 1):
        for ii, it in enumerate(c['items'], 1):
            f = os.path.join(V, (it.get('file') or 'tut-' + it['id']) + '.mp4')
            if not os.path.exists(f): continue
            z.write(f, '%s/2 - Videos tutoriales/%d - %s/%d - %s.mp4' % (BASE, ci, limpio(c['titulo']), ii, limpio(it['titulo']))); n += 1
print(out, '%.1f MB' % (os.path.getsize(out) / 1048576), n, 'videos')
