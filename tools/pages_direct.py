# -*- coding: utf-8 -*-
"""
Une page à elle pour les cours en direct, en anglais et en français (Olivier, 20/12/2026 : « la page des
cours en direct doit avoir une adresse à elle seule ») : ils ne vivaient que dans la vue « Live lessons »
de l'accueil (#live), sans adresse à donner ni à faire trouver par Google.

    python tools/pages_direct.py

écrit live-lessons/index.html et fr/cours-en-direct/index.html, et leurs adresses dans sitemap.xml (entre
<!-- direct:debut --> et <!-- direct:fin -->). Relancer quand le catalogue ou la section #live de
l'accueil change.

Rien n'est saisi ici : la présentation, les chiffres et les étapes sont repris de la section #live de
l'accueil (index.html, fr/index.html), le professeur de sa section #author ; noms, descriptions et prix
des cours et des formules viennent de js/products.js (LIVE, LIVE_FR) ; les phrases des formules sont
celles de js/app.js (renderLive). La réservation reste celle de l'accueil : chaque bouton y mène avec
?book=<cours> (js/live.js), qui ouvre aussitôt l'agenda d'Olivier.
"""
import datetime, math, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pages_examens as PE  # noqa: E402
import habillage as HB  # noqa: E402
import pages_cours as PC  # noqa: E402

ICI, SITE, e = PE.ICI, PE.SITE, PE.e
DEBUT, FIN = '<!-- direct:debut -->', '<!-- direct:fin -->'
DOSSIER = {'en': 'live-lessons', 'fr': 'fr/cours-en-direct'}
RACINE = {'en': '../', 'fr': '../../'}
ACCUEIL = {'en': 'index.html', 'fr': os.path.join('fr', 'index.html')}
# l'habillage seul (fil d'Ariane, bouton de retour, lien vers l'autre langue)
H = {'en': {'accueil': 'Home', 'retour': 'Back to the shop', 'langue': 'Version française'},
     'fr': {'accueil': 'Accueil', 'retour': 'Retour à l’accueil', 'langue': 'English version'}}


def url(lg):
    return '%s/%s/' % (SITE, DOSSIER[lg])


def accueil(lg):
    return open(os.path.join(ICI, ACCUEIL[lg]), encoding='utf-8').read()


def reserver(lg, pid=None):
    """L'agenda d'Olivier, ouvert sur l'accueil (js/live.js lit ?book)."""
    return '../index.html?book%s#live' % ('=' + pid if pid else '')


def section(lg, vue, ident):
    m = re.search(r'<section data-view="%s" id="%s"[^>]*>(.*?)\n  </section>' % (vue, ident), accueil(lg), re.S)
    if not m:
        sys.exit('Section %s introuvable dans %s' % (ident, ACCUEIL[lg]))
    return m.group(1)


def presentation(lg):
    """La tête de la section #live de l'accueil (visuel, chiffres, texte, bouton) et ses trois étapes."""
    s = section(lg, 'live', 'live')
    tete = re.search(r'(<div class="block-head live-head">.*?)\n      <ol class="live-steps">', s, re.S)
    etapes = re.search(r'<ol class="live-steps">.*?</ol>', s, re.S)
    if not (tete and etapes):
        sys.exit('Section #live de %s : tête ou étapes introuvables' % ACCUEIL[lg])
    h = tete.group(1).replace('<h2 class="section-title">', '<h1 class="section-title">', 1).replace('</h2>', '</h1>', 1)
    h = re.sub(r'<button class="btn btn-primary" data-book>(.*?)</button>',
               lambda m: '<a class="btn btn-primary" href="%s">%s</a>' % (reserver(lg), m.group(1)), h, count=1)
    texte = lambda motif: re.sub(r'<[^>]+>', '', re.search(motif, h, re.S).group(1)).strip()
    return h, etapes.group(0), texte(r'<p class="eyebrow">(.*?)</p>'), texte(r'<h1 class="section-title">(.*?)</h1>'), \
        texte(r'<p class="sub[^"]*">(.*?)</p>')


def professeur(lg):
    """La section #author de l'accueil, ses boutons menant à l'agenda et au test de niveau."""
    s = section(lg, 'author', 'author')
    s = s.replace('href="#live"', 'href="%s"' % reserver(lg))
    s = re.sub(r'href="#" data-test', 'href="../index.html?test"', s)
    return '<section class="container block" id="author">%s\n  </section>' % s


def phrases():
    """Les phrases des formules (renderLive de js/app.js), en anglais et en français, dans leur ordre."""
    s = open(os.path.join(ICI, 'js', 'app.js'), encoding='utf-8').read()
    a, b = s.index('function renderLive()'), s.index('function renderSavings')
    xs = re.findall(r't\(\s*[`"]((?:[^`"\\]|\\.)*)[`"]\s*,\s*[`"]((?:[^`"\\]|\\.)*)[`"]\s*\)', s[a:b])
    if len(xs) != 12 or xs[2][0] != 'Plans' or xs[10][0] != 'Choose this plan':
        sys.exit('js/app.js : les phrases des formules ont changé (renderLive) ; revoir phrases() de pages_direct.py')
    return {'en': [x[0] for x in xs], 'fr': [x[1] for x in xs]}


def champ(p, lg, cle):
    return (p.get('fr') or {}).get(cle, p.get(cle)) if lg == 'fr' else p.get(cle)


def cartes(c, lg, t):
    live = [p for p in c['P'] if p.get('kind') == 'live' and p.get('ready') is not False]
    seuls, formules = [p for p in live if not p.get('plan')], [p for p in live if p.get('plan')]
    une = next(p for p in live if p['id'] == 'live-60')
    h = '<div class="pay-grid">%s</div>' % ''.join(
        '<div class="pay-card live-card"><h3>%s</h3><p>%s</p><div class="live-buy"><span class="price">%s</span>'
        '<a class="btn btn-primary mini" href="%s">%s</a></div></div>' % (
            e(champ(p, lg, 'name')), e(champ(p, lg, 'desc')), PC.pz(p['usd'], p['xaf']), reserver(lg, p['id']), t[0])
        for p in seuls)
    if formules:
        blocs = ''
        for p in formules:
            eco = round(100 * (1 - p['usd'] / p['lessons'] / une['usd']))
            blocs += ('<div class="pay-card plan-card%s">%s<h4>%s</h4><p class="plan-n">%s · %s</p>'
                      '<p class="plan-price"><span class="price">%s</span> <small>%s</small></p>'
                      '<p class="plan-per">%s %s · <span class="ok">%s</span></p><p>%s</p>'
                      '<a class="btn %s mini" href="%s">%s</a></div>') % (
                ' best' if p.get('best') else '', '<span class="tag best">%s</span>' % t[5] if p.get('best') else '',
                e(champ(p, lg, 'name').split(' · ')[0]), t[6].replace('${p.lessons}', str(p['lessons'])),
                e(champ(p, lg, 'contents').lower()), PC.pz(p['usd'], p['xaf']), t[7],
                PC.pz(p['usd'] / p['lessons'], p['xaf'] / p['lessons']), t[8],
                t[9].replace('${save}', str(eco)), e(champ(p, lg, 'desc')),
                'btn-primary' if p.get('best') else 'btn-ghost', reserver(lg, p['id']), t[10])
        h += ('<div class="live-plans"><div class="plans-head"><p class="eyebrow">%s</p><h2 class="plans-title">%s</h2>'
              '<p>%s</p></div><div class="plans">%s</div><p class="note">%s</p></div>') % (
            t[2], t[3], t[4], blocs, t[11])
    return h, live


def entete(lg):
    r, autre = RACINE[lg], 'fr' if lg == 'en' else 'en'
    return '''<header class="header">
  <div class="container header-inner">
    <a href="../index.html" class="logo" aria-label="Pas à Pas FRENCH">
      <span class="logo-flag" aria-hidden="true"><i></i><i></i><i></i></span>
      Pas à Pas <span class="logo-sub">French</span>
    </a>
    <a class="lang-link" href="%s%s/" data-lang="%s" hreflang="%s" lang="%s" title="%s">%s</a>
    <a class="btn btn-ghost mini" href="../index.html">%s</a>
  </div>
%s</header>
''' % (r, DOSSIER[autre], autre, autre, autre, H[lg]['langue'], autre.upper(), H[lg]['retour'], HB.menu(lg, r, 'live'))


def pied(lg, v):
    r = RACINE[lg]
    return HB.pied(lg, r) + '''<script src="%sjs/i18n.js?v=%s"></script>
<script src="%sjs/devise.js?v=%s"></script>
<script src="%sjs/pwa.js?v=%s"></script>
</body>
</html>
''' % (r, v, r, v, r, v)


def page(c, lg, v, t):
    tete_live, etapes, sourcil, titre, sous = presentation(lg)
    offres, live = cartes(c, lg, t)
    fil = '<nav class="crumbs" aria-label="breadcrumb"><a href="../index.html">%s</a> › <span>%s</span></nav>' % (
        H[lg]['accueil'], e(sourcil))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Service', 'name': '%s · Pas à Pas FRENCH' % sourcil, 'description': sous, 'url': url(lg),
         'serviceType': sourcil, 'provider': {'@type': 'Person', 'name': 'Olivier Djoukang'},
         'offers': [{'@type': 'Offer', 'name': champ(p, lg, 'name'), 'price': p['usd'], 'priceCurrency': 'USD',
                     'url': url(lg)} for p in live]},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': H[lg]['accueil'], 'item': SITE + ('/fr/' if lg == 'fr' else '/')},
            {'@type': 'ListItem', 'position': 2, 'name': sourcil, 'item': url(lg)}]}]}
    corps = '''<main class="live-lp">
<section class="block-band"><div class="container block">
%s
%s
      %s
      %s
</div></section>
%s
</main>
''' % (fil, tete_live, etapes, offres, professeur(lg))
    h = PE.tete(lg, '%s : %s | Pas à Pas FRENCH' % (sourcil, titre) if lg == 'fr' else '%s: %s | Pas à Pas FRENCH'
                % (sourcil, titre), sous, url(lg), url('en'), url('fr'), ld, v)
    return h + entete(lg) + corps + pied(lg, v)


def poser_plan():
    jour = datetime.date.today().isoformat()
    bloc = '%s\n%s\n  %s' % (DEBUT, '\n'.join('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n  </url>' % (url(lg), jour)
                                              for lg in ('en', 'fr')), FIN)
    chemin = os.path.join(ICI, 'sitemap.xml')
    h = open(chemin, encoding='utf-8').read()
    if DEBUT in h:
        h = re.sub(re.escape(DEBUT) + '.*?' + re.escape(FIN), lambda m: bloc, h, count=1, flags=re.S)
    else:
        h = h.replace('</urlset>', bloc + '\n</urlset>', 1)
    open(chemin, 'w', encoding='utf-8').write(h)


def main():
    c, v, t = PC.lire(), PE.version(), phrases()
    for lg in ('en', 'fr'):
        d = os.path.join(ICI, DOSSIER[lg])
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page(c, lg, v, t[lg]))
    poser_plan()
    print('Pages des cours en direct écrites : %s/ et %s/ (cache v=%s) ; sitemap.xml à jour.'
          % (DOSSIER['en'], DOSSIER['fr'], v))


if __name__ == '__main__':
    main()
