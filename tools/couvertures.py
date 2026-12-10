# -*- coding: utf-8 -*-
"""Met à jour la liste COVERS de js/app.js d'après les couvertures présentes dans img/covers/
(<produit>.webp, faites par couvertures.py de l'atelier). Un produit absent de la liste montre la
couverture graphique : le site ne demande jamais une image qui n'existe pas.

    python tools/couvertures.py
"""
import glob
import os
import re
import sys

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ICI, 'js', 'app.js')


def main():
    ids = sorted(os.path.splitext(os.path.basename(f))[0]
                 for f in glob.glob(os.path.join(ICI, 'img', 'covers', '*.webp')))
    with open(APP, encoding='utf-8') as f:
        s = f.read()
    neuf, n = re.subn(r'const COVERS = new Set\(\[[^\]]*\]\);',
                      'const COVERS = new Set([%s]);' % ', '.join('"%s"' % i for i in ids), s)
    if n != 1:
        sys.exit('Ligne COVERS introuvable dans js/app.js')
    if neuf != s:
        with open(APP, 'w', encoding='utf-8') as f:
            f.write(neuf)
    print('%d couverture(s) : %s' % (len(ids), ', '.join(ids) or 'aucune (couvertures graphiques)'))


if __name__ == '__main__':
    main()
