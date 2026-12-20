# -*- coding: utf-8 -*-
"""
La barre de menu et le pied de page des pages de cours, d'examens et de livres (Olivier, 17/12/2026) :
les mêmes que sur la page d'accueil, repris de index.html ou fr/index.html au moment d'écrire la page,
jamais ressaisis. Les liens de l'accueil (#exams, livres/index.html, data-test…) sont réécrits pour
la page qui les reçoit (sa racine : '../' ou '../../').

    menu(lg, racine, actif)   le <nav class="container nav"> de l'accueil, la rubrique de la page en surbrillance
    pied(lg, racine)          le <footer> de l'accueil (sans balise script : chaque page pose les siennes)
"""
import datetime
import os
import re

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ACCUEIL = {'en': 'index.html', 'fr': os.path.join('fr', 'index.html')}


def _accueil(lg):
    return open(os.path.join(ICI, ACCUEIL[lg]), encoding='utf-8').read()


def _rebaser(h, lg, racine):
    """Les liens de l'accueil, vus depuis une page dont la racine du site est `racine`."""
    base = racine + ('fr/' if lg == 'fr' else '')
    home = base + 'index.html'
    h = re.sub(r'<li hidden><a href="#" data-install>.*?</a></li>', '', h)     # l'installation : accueil seulement
    h = h.replace('<span id="year"></span>', str(datetime.date.today().year))
    h = re.sub(r'\s*<!-- [a-z]+:(?:debut|fin) -->', '', h)          # les repères restent propres à l'accueil

    def lien(m):
        avant, url, apres = m.group(1), m.group(2), m.group(3)
        tout = m.group(0)
        if re.match(r'^(https?:|mailto:|tel:|//)', url):
            return tout
        if 'data-test' in tout:
            url = home + '?test'
        elif url == '#' or url == '':
            url = home
        elif url == '#live':                                         # les cours en direct ont leur page
            url = base + ('cours-en-direct/' if lg == 'fr' else 'live-lessons/')
        elif url.startswith('#'):
            cur = re.search(r'data-cur="([A-Z]{3})"', tout)
            url = home + ('?cur=%s' % cur.group(1) if cur else '') + url
        else:
            url = base + url
        return '%s%s%s' % (avant, url, apres)
    return re.sub(r'(<a\b[^>]*?\bhref=")([^"]*)("[^>]*>)', lien, h)


def menu(lg, racine, actif=None):
    """actif : 'courses', 'exams', 'books', 'textbooks' ou 'live' (la rubrique de la page)."""
    m = re.search(r'<nav class="container nav"[^>]*>.*?</nav>', _accueil(lg), re.S)
    if not m:
        return ''
    h = _rebaser(m.group(0), lg, racine)
    cibles = {'courses': ('#levels', 'courses/'), 'exams': ('#exams', 'examens/', 'exams/'),
              'books': ('livres/index.html', 'books/index.html'),
              'textbooks': ('#textbooks', 'textbooks/'),
              'live': ('#live', 'live-lessons/', 'cours-en-direct/')}.get(actif, ())
    if cibles:
        h = re.sub(r'<a href="([^"]*)"', lambda x: '<a class="on" aria-current="page" href="%s"' % x.group(1)
                   if any(x.group(1).endswith(c) for c in cibles) else x.group(0), h)
    return '  ' + h + '\n'


def pied(lg, racine):
    m = re.search(r'<footer class="footer">.*?</footer>', _accueil(lg), re.S)
    if not m:
        raise SystemExit('Pied de page introuvable dans %s' % ACCUEIL[lg])
    return _rebaser(m.group(0), lg, racine) + '\n'
