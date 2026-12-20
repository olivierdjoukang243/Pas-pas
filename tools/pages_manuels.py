# -*- coding: utf-8 -*-
"""
Une page par livre d'apprentissage (« Self-Study Textbook »), en anglais (Olivier, 20/12/2026), pour le
référencement : les manuels ne vivaient que dans la vue « Textbooks » de l'accueil, sans adresse à eux.

    python tools/pages_manuels.py

écrit textbooks/index.html (les manuels) et textbooks/<page>.html pour chaque produit kind "manual" de
js/products.js, les liens vers ces pages au pied de l'accueil anglais (entre <!-- manuels:debut --> et
<!-- manuels:fin -->, après les cours) et leurs adresses dans sitemap.xml (mêmes repères). Relancer quand
le catalogue change (après tools/pages_cours.py).

Rien n'est saisi ici : noms, contenus, descriptions, prix et couvertures viennent de js/products.js ; les
unités sont les modules du cours du volume (js/modules.js, tiré des sources par l'atelier), comme dans la
vue « Textbooks » de l'accueil ; les points forts et « Textbook or course? » sont repris de cette vue
(index.html). Le script ne pose que l'habillage de la page. Le site français ne vend pas les manuels.
"""
import datetime, html as H, math, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pages_examens import ICI, SITE, e, version  # noqa: E402
import habillage as HB  # noqa: E402
import pages_cours as PC  # noqa: E402

DEBUT, FIN = '<!-- manuels:debut -->', '<!-- manuels:fin -->'
DOSSIER = 'textbooks'
RUBRIQUE = 'Self-study textbooks'


def manuels(c):
    return [p for p in c['P'] if p.get('kind') == 'manual' and p.get('ready') is not False]


def niveau(p):
    return p['vol'].split('-')[0]


def tome(p):
    """« Book 1 of 2 » pour un volume en deux parties, rien pour un niveau en un seul livre."""
    m = re.search(r'-P(\d)$', p['vol'])
    return 'Book %s of 2' % m.group(1) if m else ''


def nom_page(p):
    m = re.search(r'-P(\d)$', p['vol'])
    return 'french-%s-textbook%s.html' % (niveau(p).lower(), '-%s' % m.group(1) if m else '')


def url(nom=''):
    return '%s/%s/%s' % (SITE, DOSSIER, nom)


def court(p):
    """Le nom sans la marque : « A1 — Self-Study Textbook 1 »."""
    return re.sub(r'^Pas à Pas French\s+', '', p['name'])


def desc_seule(p):
    """La description sans sa dernière phrase sur la moitié prix (dite à part, chiffrée)."""
    return re.sub(r'\s*Half price if you already have [^.]*\.$', '', p['desc'])


def moitie(p):
    """Le prix pour qui a déjà le cours : même calcul que le serveur et la vue Textbooks (js/app.js)."""
    return math.ceil(p['usd'] / 2), math.ceil(p['xaf'] / 200) * 100


def note_moitie(p):
    u, x = moitie(p)
    return ('Already have the course? Half price (%s): order with the email address of your course order.'
            % PC.pz(u, x))


def vue_accueil():
    """Les points forts et « Textbook or course? » de la vue Textbooks de l'accueil, tels quels."""
    h = open(os.path.join(ICI, 'index.html'), encoding='utf-8').read()
    ul = re.search(r'<ul class="tb-points">(.*?)</ul>', h, re.S)
    vs = re.search(r'<p class="tb-vs">(.*?)</p>', h, re.S)
    sub = re.search(r'id="textbooks".*?<p class="sub">(.*?)</p>', h, re.S)
    if not (ul and vs and sub):
        sys.exit('Vue « Textbooks » introuvable dans index.html (tb-points, tb-vs, sub)')
    points = [(H.unescape(re.sub(r'<[^>]+>', '', b)), H.unescape(re.sub(r'<[^>]+>', '', s)))
              for b, s in re.findall(r'<li><b>(.*?)</b><span>(.*?)</span></li>', ul.group(1))]
    return points, vs.group(1), H.unescape(re.sub(r'<[^>]+>', '', sub.group(1))).strip()


def lien_cours(c, p):
    """La page du cours du niveau (courses/french-a1.html), si elle existe."""
    l = next((x for x in c['L'] if x['code'] == niveau(p)), None)
    return ('../%s/%s' % (PC.DOSSIER, PC.nom_page(l)), PC.titre_niveau(l)) if l and PC.produits(c, l) else (None, None)


def entete():
    return '''<header class="header">
  <div class="container header-inner">
    <a href="../index.html" class="logo" aria-label="Pas à Pas FRENCH">
      <span class="logo-flag" aria-hidden="true"><i></i><i></i><i></i></span>
      Pas à Pas <span class="logo-sub">French</span>
    </a>
    <a class="btn btn-ghost mini" href="../index.html#textbooks">Back to the shop</a>
  </div>
''' + HB.menu('en', '../', 'textbooks') + '''</header>
'''


def fil(nom=None):
    h = '<nav class="crumbs" aria-label="breadcrumb"><a href="../index.html">Home</a> › '
    return h + ('<a href="index.html">%s</a> › <span>%s</span></nav>' % (RUBRIQUE, e(nom)) if nom
                else '<span>%s</span></nav>' % RUBRIQUE)


def fil_ld(nom=None, page=None):
    els = [{'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE + '/'},
           {'@type': 'ListItem', 'position': 2, 'name': RUBRIQUE, 'item': url()}]
    if nom:
        els.append({'@type': 'ListItem', 'position': 3, 'name': nom, 'item': page})
    return {'@type': 'BreadcrumbList', 'itemListElement': els}


def acheter(p, classe='btn-rouge btn-lg', texte=None):
    return '<a class="btn %s" href="../index.html?buy=%s#textbooks">%s</a>' % (
        classe, p['id'], texte or 'Get the textbook · %s' % PC.pz(p['usd'], p['xaf']))


def couverture(p, classe='tb-page-cover'):
    return '<img class="%s" src="../%s" alt="Cover of %s" width="600" height="849" loading="%s">' % (
        classe, e(p['cover']), e(p['name']), 'eager' if classe == 'tb-page-cover' else 'lazy')


GABARIT = '''<main class="exam-lp course-lp tb-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%(fil)s
<p class="eyebrow">Self-study textbook · Level %(code)s%(tome)s</p>
<h1>%(titre)s</h1>
<p class="lp-lead">%(desc)s</p>
%(points)s
<div class="hero-buy">%(acheter)s</div>
<p class="tb-page-half">%(moitie)s</p>
<p class="lp-note">%(contenu)s</p>
</div>
<div class="lp-hero-visual">%(couverture)s</div>
</div></section>
<section class="container course-block"><ul class="tb-points">%(atouts)s</ul><p class="tb-vs">%(vs)s</p>%(cours)s</section>
<section class="container course-block" id="syllabus"><p class="eyebrow">Inside the book</p><h2 class="section-title">The units</h2>%(unites)s</section>
<section class="container lp-others"><h2>Other self-study textbooks</h2><ul class="exam-links-list">%(voisins)s<li><a href="index.html">All self-study textbooks</a></li></ul></section>
</main>
<div class="buy-bar" id="buyBar" hidden><div class="container buy-bar-in"><span><b>%(court)s</b> · %(prix)s</span>%(barre)s</div></div>
<script>(function(){var b=document.getElementById("buyBar"),h=document.querySelector(".lp-hero");if(!b||!h||!("IntersectionObserver" in window))return;
new IntersectionObserver(function(x){b.hidden=x[0].isIntersecting}).observe(h)})();</script>
'''


def page_manuel(p, c, v, vue):
    points, vs, _ = vue
    canon = url(nom_page(p))
    t = tome(p)
    lien, titre_cours = lien_cours(c, p)
    vs_page = vs.replace('href="#levels"', 'href="%s"' % (lien or '../index.html#levels'))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Book', 'name': p['name'], 'description': desc_seule(p), 'url': canon, 'inLanguage': 'en',
         'image': '%s/%s' % (SITE, p['cover']), 'bookFormat': 'https://schema.org/EBook',
         'educationalLevel': niveau(p), 'about': 'French (%s)' % niveau(p),
         'publisher': {'@type': 'Organization', 'name': 'Pas à Pas FRENCH', 'url': SITE + '/'},
         'offers': {'@type': 'Offer', 'price': p['usd'], 'priceCurrency': 'USD', 'category': 'Paid',
                    'availability': 'https://schema.org/InStock', 'url': canon}},
        fil_ld(p['name'], canon)]}
    i = manuels(c).index(p)
    voisins = ''.join('<li><a href="%s" title="%s">%s</a></li>' % (nom_page(x), e(x['name']), e(court(x)))
                      for x in manuels(c) if x is not p)
    corps = GABARIT % dict(
        fil=fil(p['name']), code=e(niveau(p)), tome=(' · ' + t) if t else '', titre=e(p['name']), desc=e(desc_seule(p)),
        points=PC.coches([e(a) for a, _ in points]), acheter=acheter(p), moitie=note_moitie(p), contenu=e(p['contents']),
        couverture=couverture(p),
        atouts=''.join('<li><b>%s</b><span>%s</span></li>' % (e(a), e(b)) for a, b in points), vs=vs_page,
        cours=('<p class="course-next">The course of this level: <a href="%s">%s &rarr;</a></p>' % (lien, e(titre_cours)))
        if lien else '',
        unites=PC.modules_html(c, {'id': p['owners'][0]}) or '<p>%s</p>' % e(p['contents']),
        voisins=voisins, court=e(court(p)), prix=PC.pz(p['usd'], p['xaf']),
        barre=acheter(p, 'btn-rouge', 'Get it · %s' % PC.pz(p['usd'], p['xaf'])))
    desc = '%s %s.' % (desc_seule(p), p['contents'])
    titre = '%s · PDF + MP3 for English speakers | Pas à Pas FRENCH' % p['name']
    return PC.tete_cours(titre, desc, canon, ld, v) + entete() + corps + PC.pied(v)


def page_liste(c, v, vue):
    points, vs, sub = vue
    canon = url()
    cartes = ''
    for p in manuels(c):
        t = tome(p)
        cartes += ('<article class="tb-card"><a href="%s">%s</a><div class="tb-body"><p class="tb-level"><b>%s</b>%s</p>'
                   '<h3><a href="%s">%s</a></h3><small>%s</small><p>%s</p><div class="tb-buy"><span class="price">%s</span>'
                   '<a class="btn btn-ghost mini" href="%s">See the textbook</a></div></div></article>') % (
            nom_page(p), couverture(p, 'cover-tb tb-list-cover'), e(niveau(p)), (' ' + t) if t else ' Complete level',
            nom_page(p), e(court(p)), e(p['contents']), e(desc_seule(p)), PC.pz(p['usd'], p['xaf']), nom_page(p))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'ItemList', 'name': 'French self-study textbooks for English speakers', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'url': url(nom_page(p)), 'name': p['name']}
            for i, p in enumerate(manuels(c))]}, fil_ld()]}
    corps = '''<main class="exam-lp tb-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%s
<p class="eyebrow">French for English speakers · PDF + MP3</p>
<h1>French self-study textbooks</h1>
<p class="lp-lead">%s</p>
</div>
</div></section>
<section class="container course-block"><ul class="tb-points">%s</ul><p class="tb-vs">%s</p><div class="tb-list">%s</div></section>
</main>
''' % (fil(), e(sub), ''.join('<li><b>%s</b><span>%s</span></li>' % (e(a), e(b)) for a, b in points),
       vs.replace('href="#levels"', 'href="../%s/index.html"' % PC.DOSSIER), cartes)
    return PC.tete_cours('French self-study textbooks for English speakers, PDF + MP3 | Pas à Pas FRENCH',
                         sub, canon, ld, v) + entete() + corps + PC.pied(v)


def poser(chemin, bloc, avant):
    h = open(chemin, encoding='utf-8').read()
    if DEBUT in h:
        h = re.sub(re.escape(DEBUT) + '.*?' + re.escape(FIN), lambda m: bloc, h, count=1, flags=re.S)
    else:
        if avant not in h:
            sys.exit('Repère introuvable dans %s : %s' % (chemin, avant))
        h = h.replace(avant, bloc + '\n  ' + avant, 1)
    open(chemin, 'w', encoding='utf-8').write(h)


def liens_accueil(c):
    return ('%s\n  <nav class="container exam-links" aria-label="%s"><h4><a href="%s/index.html">All self-study textbooks</a></h4>'
            '<ul>%s</ul></nav>\n  %s') % (DEBUT, RUBRIQUE, DOSSIER, ''.join(
                '<li><a href="%s/%s" title="%s">%s</a></li>' % (DOSSIER, nom_page(p), e(p['name']), e(court(p)))
                for p in manuels(c)), FIN)


def plan(c):
    jour = datetime.date.today().isoformat()
    urls = [url()] + [url(nom_page(p)) for p in manuels(c)]
    return '%s\n%s\n  %s' % (DEBUT, '\n'.join('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n  </url>' % (u, jour)
                                               for u in urls), FIN)


def main():
    c, v = PC.lire(), version()
    if not manuels(c):
        sys.exit('Aucun livre d’apprentissage en vente dans js/products.js : rien à écrire.')
    vue = vue_accueil()
    # les liens de l'accueil d'abord : le pied de chaque page est repris de l'accueil (habillage.py)
    poser(os.path.join(ICI, 'index.html'), liens_accueil(c), '<!-- examens:debut -->')
    d = os.path.join(ICI, DOSSIER)
    os.makedirs(d, exist_ok=True)
    for p in manuels(c):
        open(os.path.join(d, nom_page(p)), 'w', encoding='utf-8').write(page_manuel(p, c, v, vue))
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page_liste(c, v, vue))
    poser(os.path.join(ICI, 'sitemap.xml'), plan(c), '</urlset>')
    print('%d pages de manuel et la liste écrites (cache v=%s) ; liens de l’accueil et sitemap.xml à jour.'
          % (len(manuels(c)), v))


if __name__ == '__main__':
    main()
