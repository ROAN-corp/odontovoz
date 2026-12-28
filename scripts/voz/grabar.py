"""Graba los nombres que dice el televisor de SalaVoz cuando el aparato no tiene voz propia.
Voz: Piper es_AR «daniela» (datos OpenSLR 61, CC BY-SA 4.0). Modelo (bajar y descomprimir):
  https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-es_AR-daniela-high.tar.bz2
Necesita: pip install onnxruntime numpy · apt install espeak-ng ffmpeg
Uso: MODELO_TTS=/ruta/al/modelo python3 scripts/voz/grabar.py     (graba solo lo que falta)
Salida: sitio/voz/n/<nombre>.mp3 · sitio/voz/n/_<letra>.mp3 · sitio/voz/n/pasa-*.mp3 · sitio/voz/nombres.js
Para sumar un nombre: agregarlo en nombres.txt (con sus tildes) y volver a correr."""
import json, os, re, subprocess, sys, unicodedata, wave, pathlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'sitio' / 'voz' / 'n'
D = os.environ.get('MODELO_TTS', 'vits-piper-es_AR-daniela-high')
LETRAS = {'a': 'a', 'b': 'be', 'c': 'ce', 'd': 'de', 'e': 'e', 'f': 'efe', 'g': 'ge', 'h': 'ache', 'i': 'i', 'j': 'jota', 'k': 'ka', 'l': 'ele', 'm': 'eme',
          'n': 'ene', 'o': 'o', 'p': 'pe', 'q': 'cu', 'r': 'erre', 's': 'ese', 't': 'te', 'u': 'u', 'v': 've', 'w': 'doble ve', 'x': 'equis', 'y': 'i griega', 'z': 'zeta'}
NUM = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte']


def clave(t):
    """Cómo se busca un nombre: sin tildes ni mayúsculas (igual que en sala.html)."""
    return re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', t.lower()))


def lista():
    """nombres.txt: un nombre por palabra; «Nombre=Cómo se dice» para los que no se leen como se escriben."""
    out = {}
    for linea in (HERE / 'nombres.txt').read_text(encoding='utf-8').splitlines():
        if linea.startswith('#'):
            continue
        for w in linea.split():
            nom, _, dicho = w.partition('=')
            out.setdefault(clave(nom), dicho.replace('_', ' ') or nom)
    return out


def trabajos():
    j = [(k, v + ',') for k, v in lista().items()]
    j += [('_' + k, v + ',') for k, v in LETRAS.items()]
    j += [('pasa-%d' % i, 'pasar al consultorio %s.' % NUM[i]) for i in range(1, 21)]
    j += [('pasa-recepcion', 'pasar a recepción.'), ('pasa', 'pasar al consultorio.')]
    return j


_S = None


def modelo():
    global _S
    if _S is None:
        import onnxruntime as ort
        mod = [f for f in os.listdir(D) if f.endswith('.onnx')][0]
        cfg = json.load(open(os.path.join(D, mod + '.json')))
        op = ort.SessionOptions(); op.intra_op_num_threads = 1
        _S = (ort.InferenceSession(os.path.join(D, mod), sess_options=op, providers=['CPUExecutionProvider']), cfg)
    return _S


def fonemas(t):
    out = []
    for p in re.findall(r'[^,.]+|[,.]', t):
        if p in ',.':
            out.append(p)
        else:
            out.append(subprocess.run(['espeak-ng', '-v', 'es-419', '-q', '--ipa', p.strip()], capture_output=True, text=True).stdout.replace('\n', ' ').strip())
    return ''.join(out)


def decir(t):
    s, cfg = modelo()
    m = cfg['phoneme_id_map']
    r = list(m['^'])
    for ch in fonemas(t):
        if ch in m:
            r += m[ch] + m['_']
    x = np.array([r + m['$']], dtype=np.int64)
    inf = cfg['inference']
    a = s.run(None, {'input': x, 'input_lengths': np.array([x.shape[1]], dtype=np.int64),
                     'scales': np.array([inf['noise_scale'] * .8, 1.12, inf['noise_w'] * .8], dtype=np.float32)})[0].squeeze()
    return a, cfg['audio']['sample_rate']


def grabar(job):
    nombre, texto = job
    a, sr = decir(texto)
    fuerte = np.flatnonzero(np.abs(a) > .004 * np.abs(a).max())            # saca el silencio de las puntas
    a = a[max(0, fuerte[0] - int(sr * .09)):fuerte[-1] + int(sr * .1)]
    a = (a / np.abs(a).max() * .93 * 32767).astype(np.int16)
    tmp = OUT / (nombre + '.wav')
    w = wave.open(str(tmp), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.tobytes()); w.close()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', 'volume=4dB,alimiter=limit=0.97:level=false', '-ac', '1', '-b:a', '40k', '-map_metadata', '-1', str(OUT / (nombre + '.mp3'))], check=True)
    tmp.unlink()


def indice():
    ks = sorted(k for k in lista() if (OUT / (k + '.mp3')).exists())
    (OUT.parent / 'nombres.js').write_text("/* Nombres grabados para el televisor de SalaVoz (scripts/voz/grabar.py). */\nvar OV_NOMBRES = ' " + ' '.join(ks) + " ';\n", encoding='utf-8')
    return len(ks)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    faltan = [j for j in trabajos() if '--todo' in sys.argv or not (OUT / (j[0] + '.mp3')).exists()]
    print('a grabar:', len(faltan))
    with ProcessPoolExecutor(os.cpu_count() or 2) as ex:
        list(ex.map(grabar, faltan, chunksize=8))
    print('nombres en el índice:', indice())
