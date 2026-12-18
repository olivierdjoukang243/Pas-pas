# -*- coding: utf-8 -*-
"""
Importe dans le site les livres de lecture exportés par l'atelier (livres_site.py).

    python tools/importer_livres.py <chemin>/livraison/site/livres.zip     (ou le dossier livres/)

Écrit, d'après livres.json et rien d'autre (titres, sous-titres, pages d'accueil et résumés viennent des
lots du livre et de son complément en français ; seuls les intitulés de la page sont écrits ici) :

  books/<livre>.html, books/index.html               les pages anglaises (adresses fixées par l'atelier :
  fr/livres/<livre>.html, fr/livres/index.html       PAGE_LIVRE de livres_rendre.py, liens des extraits)
  img/books/<livre>.webp                             couvertures (l'histoire 1 offerte n'est plus publiée : elle se
                                                     demande avec un e-mail, js/histoire.js, et se lit dans « Mes cours »,
                                                     tatouée au nom du lecteur, Olivier, 18/12/2026)
  js/products.js, entre // livres:debut et // livres:fin
                                                     un produit par livre et par site : book-<livre> (édition
                                                     anglaise) et book-<livre>-fr (édition entièrement française),
                                                     au prix de l'export ; le serveur les livre (stock-prive)
  sitemap.xml, entre <!-- livres:debut --> et <!-- livres:fin -->
  index.html, fr/index.html                          le lien du menu (Readers, Livres) et, entre les mêmes repères,
                                                     la liste des livres au pied de la page

Un livre absent de l'export disparaît du site à l'import suivant.
"""
import datetime
import glob
import json
import os
import re
import shutil
import sys
import tempfile
import zipfile

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ICI, 'tools'))
import pages_examens as PE  # noqa: E402
import habillage as HB  # noqa: E402  (en-tête, CSP, pied : les mêmes que les pages d'examen)

e = PE.e
SITE = PE.SITE
CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z"/></svg>'

T = {
    'en': {'dir': 'books', 'racine': '../', 'home': 'index.html', 'autre': 'fr', 'langue': 'Version française',
           'locale': 'en_US', 'accueil': 'Home', 'liste': 'French storybooks', 'retour': 'Back to the shop',
           'eyebrow': 'French storybook · %s', 'serie': 'Pas à Pas FRENCH storybooks',
           'checks': ['<b>%d illustrated stories</b>, each one complete', '%s',
                      'A glossary and comprehension questions after every story, with the answer key',
                      'A PDF to read or print, and a web edition that corrects your answers',
                      'Story 1 is free: read it before you buy'],
           'images': {4: 'Four pictures sum up every story', 1: 'One picture opens every story'},
           'acheter': 'Get all the stories · %s', 'acheter_court': 'Get it · %s',
           'extrait': 'Read story 1 free',
           'note': 'Secure payment by card, Apple Pay, Google Pay, MTN MoMo or Orange Money · files yours to keep, '
                   'sent to you today', 'note_suite': 'files yours to keep, sent to you today',
           'offert_bandeau': 'Story 1 free', 'lire': 'Read story 1 free',
           'comment': 'How to read these stories', 'histoires': 'The %d stories', 'offerte': 'free',
           'final': 'Read all %d stories', 'autres': 'More French storybooks', 'tous': 'All the French storybooks',
           'liste_titre': 'French storybooks for kids and beginners: short stories by level',
           'liste_h1': 'French storybooks to read with your kids, from absolute beginner to upper intermediate',
           'liste_lead': 'Twenty illustrated stories in every storybook, written for your level, with a glossary and '
                         'questions after each one. Story 1 is always free.'
                         ' Read them on your own, with '
                         'your teenagers, or aloud to your children at bedtime.',
           'voir': 'See the stories', 'prix_de': '%s', 'niveau': '%s',
           'desc': '%s. %d illustrated stories in French for %s learners, with a glossary and questions. Story 1 free.',
           'produit_contenu': '%d illustrated stories · PDF and web edition',
           'apropos': 'About the series'},
    'fr': {'dir': 'fr/livres', 'racine': '../../', 'home': 'fr/index.html', 'autre': 'en', 'langue': 'English version',
           'locale': 'fr_FR', 'accueil': 'Accueil', 'liste': 'Livres d’histoires', 'retour': 'Retour à la boutique',
           'eyebrow': 'Livre d’histoires · Niveau %s', 'serie': 'Les livres d’histoires Pas à Pas FRENCH',
           'checks': ['<b>%d histoires illustrées</b>, chacune complète', '%s',
                      'Un glossaire et des questions de compréhension après chaque histoire, avec le corrigé',
                      'Un PDF à lire ou à imprimer, et une édition web qui corrige vos réponses',
                      'L’histoire 1 est offerte : lisez-la avant d’acheter'],
           'images': {4: 'Quatre images résument chaque histoire', 1: 'Une image ouvre chaque histoire'},
           'acheter': 'Obtenir les histoires · %s', 'acheter_court': 'Obtenir · %s',
           'extrait': 'Lire l’histoire 1 gratuitement',
           'note': 'Paiement sécurisé par carte, Apple Pay, Google Pay, MTN MoMo ou Orange Money · fichiers à vous, '
                   'envoyés aujourd’hui', 'note_suite': 'fichiers à vous, envoyés aujourd’hui',
           'offert_bandeau': 'Histoire 1 offerte', 'lire': 'Lire gratuitement',
           'comment': 'Comment lire ces histoires', 'histoires': 'Les %d histoires', 'offerte': 'offerte',
           'final': 'Lisez les %d histoires', 'autres': 'D’autres livres d’histoires', 'tous': 'Tous les livres d’histoires',
           'liste_titre': 'Livres d’histoires pour enfants et débutants en français facile, par niveau',
           'liste_h1': 'Des livres d’histoires à lire et à faire lire aux enfants, de A0 à B2',
           'liste_lead': 'Vingt histoires illustrées dans chaque livre, écrites pour votre niveau, avec un glossaire '
                         'et des questions après chacune. L’histoire 1 est toujours offerte.'
                         ' Lisez-les seul, '
                         'avec vos ados, ou à voix haute à vos enfants le soir.',
           'voir': 'Voir les histoires', 'prix_de': '%s', 'niveau': 'Niveau %s',
           'desc': '%s. %d histoires illustrées en français, niveau %s, avec glossaire et questions. Histoire 1 offerte.',
           'produit_contenu': '%d histoires illustrées · PDF et édition web',
           'apropos': 'À propos de la collection'},
}

# Le niveau sur le site anglais (Olivier, 13/12/2026) : les mots que tout anglophone comprend, au lieu des codes
# du CECR ; le site français garde A0 … B2. Les données structurées gardent le code (educationalLevel).
NIVEAU_EN = {'A0': 'Absolute beginner', 'A1': 'Beginner', 'A2': 'Elementary', 'B1': 'Intermediate',
             'B2': 'Upper intermediate', 'C1': 'Advanced', 'C2': 'Mastery'}


# Les titres des groupes de la liste (intitulés de la page) : un par niveau.
GROUPE = {'en': dict(NIVEAU_EN),
          'fr': {'A0': 'Niveau A0 · grand débutant', 'A1': 'Niveau A1 · débutant', 'A2': 'Niveau A2 · élémentaire',
                 'B1': 'Niveau B1 · intermédiaire', 'B2': 'Niveau B2 · intermédiaire avancé', 'C1': 'Niveau C1 · avancé',
                 'C2': 'Niveau C2 · maîtrise'}}


def niv(b, lg):
    return NIVEAU_EN.get(b['niveau'], b['niveau']) if lg == 'en' else b['niveau']


# Lire en famille (Olivier, 13/12/2026 : « inviter à lire les histoires aux enfants ou à les faire lire par les
# enfants ») : à qui chaque livre convient, choix de l'atelier d'après ses histoires. Enfants : A0 (petites
# mésaventures drôles) et A1 (enquêtes douces à Montmartre, un chien, un chat) ; ados (12 ans et plus) : A2
# (suspense) et B1 (enquêtes) ; le B2 (romans noirs : meurtres, chantage) reste pour adultes, sans invitation.
# Un livre absent de la table n'en reçoit aucune.
PUBLIC = {'a0-quotidien': 'enfants', 'a1-enquetes': 'enfants', 'a2-suspense': 'ados', 'b1-detective': 'ados',
          # Olivier, 17/12/2026
          'a1-voyage': 'enfants', 'a2-gourmand': 'enfants', 'a2-legendes': 'ados', 'b1-temps': 'ados'}
FAMILLE = {
    'en': {
        'enfants': {'check': 'Perfect for story time: read it to your children, or let them read it on their own',
                    'tag': 'Family reading', 'titre': 'Story time, in French',
                    'texte': ['Tonight, read one story aloud to your children. Each one is short, complete and told in '
                              'four pictures, so even the youngest follow along before they know every word.',
                              'Then let them take over. With the glossary after each story, they read on their own, '
                              'answer the questions and see their progress. French becomes a moment you share, '
                              'not homework.'],
                    'bouton': 'Read story 1 together, free'},
        'ados': {'check': 'Teenagers love it too (12+): gripping French, far from the textbook',
                 'tag': 'Teens 12+', 'titre': 'For the whole family, from age 12',
                 'texte': ['Suspense, clues and twists keep teenagers turning the pages, and every page is real '
                           'French at their level. Give it to a teen learning French at school: the glossary and '
                           'questions after each story make it reading they do on their own.',
                           'Even better, read the same story, then compare your answers at dinner.'],
                 'bouton': 'Read story 1 free'}},
    'fr': {
        'enfants': {'check': 'Idéal pour l’heure de l’histoire : lisez-le à vos enfants, ou laissez-les le lire seuls',
                    'tag': 'Lecture en famille', 'titre': 'L’heure de l’histoire, en français',
                    'texte': ['Ce soir, lisez une histoire à voix haute à vos enfants. Chacune est courte, complète et '
                              'racontée en quatre images : même les plus jeunes suivent avant de connaître tous les mots.',
                              'Puis passez-leur la main. Avec le glossaire après chaque histoire, ils lisent seuls, '
                              'répondent aux questions et voient leurs progrès. Le français devient un moment partagé, '
                              'pas un devoir.'],
                    'bouton': 'Lire l’histoire 1 ensemble, offerte'},
        'ados': {'check': 'Les ados l’adorent aussi (dès 12 ans) : du français captivant, loin du manuel',
                 'tag': 'Ados 12 ans et +', 'titre': 'Pour toute la famille, dès 12 ans',
                 'texte': ['Suspense, indices et rebondissements : les ados tournent les pages, et chaque page est du '
                           'vrai français à leur niveau. Offrez-le à un ado qui apprend le français à l’école : le '
                           'glossaire et les questions après chaque histoire en font une lecture qu’il mène seul.',
                           'Mieux encore : lisez la même histoire, puis comparez vos réponses au dîner.'],
                 'bouton': 'Lire l’histoire 1 gratuitement'}},
}


def famille(b, lg):
    return FAMILLE[lg].get(PUBLIC.get(b['id']))


STYLE = '''<style>
.book-cover{width:100%;height:auto;max-width:340px;aspect-ratio:2/3;object-fit:cover;border-radius:10px;display:block;margin:0 auto;
box-shadow:0 18px 40px rgba(0,0,0,.35)}
.book-sub{font-size:1.15rem;margin:0 0 .4em;color:rgba(255,255,255,.88)}
.book-block{max-width:900px;padding:2.5rem 0 0}
.book-intro p{margin:0 0 .9em;line-height:1.65}
.book-stories{list-style:none;padding:0;margin:0;display:grid;gap:.9rem}
.book-stories li{border-left:3px solid #e3e7ef;padding:.2rem 0 .2rem .9rem}
.book-stories li.free{border-color:#d6283b}
.book-stories b{display:block}.book-stories span{color:#5a6273}
.book-stories .tag{font-size:.75rem;background:#d6283b;color:#fff;border-radius:99px;padding:.05em .6em;margin-left:.4em}
.book-about{background:#f6f1e7;border-radius:14px;padding:1.4rem 1.5rem}
.book-family{background:#fff4e0;border:2px solid #f2c46b;border-radius:16px;padding:1.5rem 1.6rem}
.book-family h2{margin-top:0}.book-family p{margin:0 0 .8em;line-height:1.6;font-size:1.05rem}
.book-card .fam{font-size:.75rem;font-weight:700;background:#fff4e0;color:#8a5a00;border-radius:99px;padding:.15em .7em;align-self:flex-start}
.book-about p{margin:0 0 .7em}
.book-liste{padding-bottom:3rem}
.book-niveau{font-size:1.45rem;margin:2.2rem 0 0;padding-bottom:.4rem;border-bottom:3px solid #d6283b;display:inline-block}
.book-grid{list-style:none;padding:0;margin:1.1rem 0 0;display:grid;gap:1.4rem;
grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
.book-card{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 6px 20px rgba(20,30,70,.1);display:flex;
flex-direction:column}
.book-card .couv{position:relative;display:block}
.book-card img{width:100%;height:auto;aspect-ratio:2/3;object-fit:cover;display:block;transition:transform .25s}
.book-card:hover img{transform:scale(1.03)}.book-card .couv{overflow:hidden}
.book-card .ruban{position:absolute;left:.7rem;top:.7rem;background:#d6283b;color:#fff;font-weight:700;font-size:.8rem;
border-radius:99px;padding:.3em .85em;box-shadow:0 3px 10px rgba(0,0,0,.3)}
.book-card>div{padding:1rem 1.05rem 1.15rem;display:flex;flex-direction:column;gap:.45rem;flex:1}
.book-card .lvl{font-size:.78rem;font-weight:700;color:#d6283b;letter-spacing:.04em;text-transform:uppercase}
.book-card h3{margin:0;font-size:1.18rem;line-height:1.25}.book-card h3 a{text-decoration:none;color:#14204a}
.book-card h3 a:hover{text-decoration:underline}
.book-card p{margin:0;color:#3a4252;font-size:.97rem;line-height:1.5}
.book-card .prix{font-size:1.15rem;color:#14204a}
.book-card .actions{margin-top:auto;display:flex;flex-wrap:wrap;gap:.5rem;padding-top:.4rem}
@media (max-width:560px){.book-grid{grid-template-columns:repeat(2,1fr);gap:.9rem}.book-card h3{font-size:1rem}
.book-card p{font-size:.88rem}.book-card>div{padding:.75rem .75rem .9rem}.book-card .actions .btn{width:100%;text-align:center}
.book-card .ruban{font-size:.7rem;left:.45rem;top:.45rem}}
.book-lp .lp-hero .btn-ghost{color:#fff;border-color:rgba(255,255,255,.55)}
@media (max-width:860px){.book-cover{max-width:240px}}
</style>
'''


def rogner_couverture(chemin, taille=(600, 900), seuil=6, maxi=.25):
    """Comme rogner_bords de livres_site.py (atelier) : enlève un cadre uni presque blanc ou presque noir laissé par
    le générateur d'images, puis recadre en 2:3 ; une couverture sans cadre n'est pas touchée."""
    from PIL import Image, ImageStat
    im = Image.open(chemin).convert('RGB')

    def uni(boite):
        st = ImageStat.Stat(im.crop(boite))
        clair = min(st.mean) > 225 and max(st.mean) - min(st.mean) < 30
        return max(st.stddev) < seuil and (clair or max(st.mean) < 30)
    W, H = im.size
    h, b, g, d = 0, H, 0, W
    while h < H * maxi and uni((0, h, W, h + 1)):
        h += 1
    while H - b < H * maxi and uni((0, b - 1, W, b)):
        b -= 1
    while g < W * maxi and uni((g, h, g + 1, b)):
        g += 1
    while W - d < W * maxi and uni((d - 1, h, d, b)):
        d -= 1
    if (g, h, d, b) == (0, 0, W, H):
        return False
    im = im.crop((g, h, d, b))
    w, t = taille
    r = max(w / im.width, t / im.height)
    im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - t) // 2
    im.crop((x, y, x + w, y + t)).save(chemin, 'WEBP', quality=72, method=6)
    return True


def prix(b, lg='en', court=False):
    """Le prix dans la devise du visiteur (js/devise.js) ; écrit en dollars et FCFA pour qui n'a pas JavaScript."""
    if not b.get('xaf'):
        return '$%s' % b['usd']
    usd, xaf = '$%s' % b['usd'], '%s FCFA' % '{:,}'.format(b['xaf']).replace(',', ' ')
    txt = (xaf if lg == 'fr' else usd) if court else ('%s · %s' % (xaf, usd) if lg == 'fr' else '%s · %s' % (usd, xaf))
    return '<span data-usd="%s" data-xaf="%s">%s</span>' % (b['usd'], b['xaf'], txt)


def note(lg):
    t = T[lg]
    return '<p class="lp-note" data-paiement="%s">%s</p>' % (e(t['note_suite']), t['note'])


def pid(b, lg):
    return 'book-%s%s' % (b['id'], '-fr' if lg == 'fr' else '')


def acheter(b, lg):
    return '%s?buy=%s' % ('../index.html', pid(b, lg))     # books/ → index.html, fr/livres/ → fr/index.html


def page_url(b, lg):
    return '%s/%s' % (SITE, b['pages'][lg])


def entete(lg, autre_lien, actif='books'):
    t, r = T[lg], T[lg]['racine']
    return '''<header class="header">
  <div class="container header-inner">
    <a href="%(r)s%(home)s" class="logo" aria-label="Pas à Pas FRENCH">
      <span class="logo-flag" aria-hidden="true"><i></i><i></i><i></i></span>
      Pas à Pas <span class="logo-sub">French</span>
    </a>
    <a class="lang-link" href="%(autre_lien)s" data-lang="%(a)s" hreflang="%(a)s" lang="%(a)s" title="%(langue)s">%(A)s</a>
    <a class="btn btn-ghost mini" href="%(r)s%(home)s">%(retour)s</a>
  </div>
%(menu)s</header>
''' % dict(r=r, home=t['home'], autre_lien=autre_lien, a=t['autre'], A=t['autre'].upper(), langue=t['langue'],
           retour=t['retour'], menu=HB.menu(lg, r, actif))


def tete(lg, titre, desc, canon, alt_en, alt_fr, ld, v):
    PE.T[lg]['racine'] = T[lg]['racine']
    return PE.tete(lg, titre, desc, canon, alt_en, alt_fr, ld, v).replace('</head>', STYLE + '</head>', 1)


def pied(lg, v):
    r = T[lg]['racine']
    return HB.pied(lg, r) + '''<script src="%sjs/i18n.js?v=%s"></script>
<script src="%sjs/devise.js?v=%s"></script>
<script src="%sjs/histoire.js?v=%s"></script>
<script src="%sjs/pwa.js?v=%s"></script>
</body>
</html>
''' % (r, v, r, v, r, v, r, v)


def fil(lg, nom=None):
    t, r = T[lg], T[lg]['racine']
    h = '<nav class="crumbs" aria-label="breadcrumb"><a href="%s%s">%s</a> › ' % (r, t['home'], t['accueil'])
    return h + ('<a href="index.html">%s</a> › <span>%s</span></nav>' % (t['liste'], e(nom)) if nom
                else '<span>%s</span></nav>' % t['liste'])


def fil_ld(lg, nom=None, page=None):
    t = T[lg]
    els = [{'@type': 'ListItem', 'position': 1, 'name': t['accueil'], 'item': SITE + ('/fr/' if lg == 'fr' else '/')},
           {'@type': 'ListItem', 'position': 2, 'name': t['liste'], 'item': '%s/%s/' % (SITE, t['dir'])}]
    if nom:
        els.append({'@type': 'ListItem', 'position': 3, 'name': nom, 'item': page})
    return {'@type': 'BreadcrumbList', 'itemListElement': els}


def sous_titre(b, lg):
    x = b[lg]
    return x.get('sous_titre') or x.get('sous_titre_livre') or ''


def page_livre(b, tous, auteur, lg, v):
    t, r, x = T[lg], T[lg]['racine'], b[lg]
    n = b['histoires']
    st = sous_titre(b, lg)
    desc = t['desc'] % (st or x['titre'], n, niv(b, lg))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Book', 'name': x['titre'], 'description': desc, 'url': page_url(b, lg), 'inLanguage': 'fr',
         'image': '%s/%s' % (SITE, b['couverture']), 'bookFormat': 'https://schema.org/EBook',
         'educationalLevel': b['niveau'], 'author': {'@type': 'Person', 'name': 'Olivier Djoukang'},
         'publisher': {'@type': 'Organization', 'name': 'Pas à Pas FRENCH', 'url': SITE + '/'},
         'offers': {'@type': 'Offer', 'price': b['usd'], 'priceCurrency': 'USD',
                    'availability': 'https://schema.org/InStock', 'url': page_url(b, lg)}},
        fil_ld(lg, x['titre'], page_url(b, lg))]}
    offre = 'data-histoire="%s" data-histoire-nom="%s"' % (pid(b, lg), e(x['titre']))   # l'histoire 1 dans « Mes cours »
    autre = '%s%s' % (r, b['pages']['fr' if lg == 'en' else 'en'])
    checks = [t['checks'][0] % n, t['images'].get(b['images'], t['images'][4])] + t['checks'][2:]
    fam = famille(b, lg)
    if fam:
        checks.insert(1, '<b>%s</b>' % fam['check'])
    hist = ''.join('<li%s><b>%d. %s%s</b><span>%s</span></li>' % (
        ' class="free"' if h['gratuit'] else '', h['n'], e(h['titre']),
        ' <span class="tag">%s</span>' % t['offerte'] if h['gratuit'] else '', e(h['resume'])) for h in x['histoires'])
    autres = [o for o in tous if o['id'] != b['id']]
    apropos = auteur.get(lg) or {}
    h = tete(lg, '%s · %s | Pas à Pas FRENCH' % (x['titre'], t['eyebrow'] % niv(b, lg)), desc, page_url(b, lg),
             page_url(b, 'en'), page_url(b, 'fr'), ld, v)
    h += entete(lg, autre)
    h += '''<main class="exam-lp course-lp book-lp">
<section class="lp-hero"><div class="container lp-hero-inner">
<div class="lp-hero-text">
%(fil)s
<p class="eyebrow">%(eyebrow)s</p>
<h1>%(titre)s</h1>
%(st)s
<ul class="lp-checks">%(checks)s</ul>
<div class="hero-buy"><p class="hero-price"><b>%(prix)s</b></p><a class="btn btn-rouge btn-lg" href="%(buy)s">%(acheter)s</a></div>
<div class="lp-cta"><button type="button" class="btn btn-clair btn-lg" %(offre)s>%(extrait)s</button></div>
%(note)s
</div>
<div class="lp-hero-visual"><img class="book-cover" src="%(r)s%(couv)s" alt="%(titre)s" width="600" height="900"></div>
</div></section>
<section class="container book-block book-intro">%(comment)s%(intro)s</section>
%(famille)s
<section class="container book-block"><h2 class="section-title">%(nh)s</h2><ol class="book-stories">%(hist)s</ol></section>
%(apropos)s
<section class="course-final"><div class="container"><h2>%(final)s</h2><div class="lp-cta center">
<a class="btn btn-rouge btn-lg" href="%(buy)s">%(acheter)s</a>
<button type="button" class="btn btn-clair btn-lg" %(offre)s>%(extrait)s</button></div>
%(note)s</div></section>
<section class="container lp-others"><h2>%(autres_t)s</h2><ul class="exam-links-list">%(autres)s<li><a href="index.html">%(tous)s</a></li></ul></section>
</main>
<div class="buy-bar" id="buyBar" hidden><div class="container buy-bar-in"><span><b>%(titre)s</b> · %(prix_court)s</span><a class="btn btn-rouge" href="%(buy)s">%(court)s</a></div></div>
<script>(function(){var b=document.getElementById("buyBar"),h=document.querySelector(".lp-hero");if(!b||!h||!("IntersectionObserver" in window))return;
new IntersectionObserver(function(x){b.hidden=x[0].isIntersecting}).observe(h)})();</script>
''' % dict(fil=fil(lg, x['titre']), eyebrow=t['eyebrow'] % niv(b, lg), titre=e(x['titre']),
           famille=('<section class="container book-block"><div class="book-family"><h2 class="section-title">%s</h2>%s'
                    '<button type="button" class="btn btn-rouge" %s>%s</button></div></section>' % (
                        fam['titre'], ''.join('<p>%s</p>' % p for p in fam['texte']), offre, fam['bouton'])
                    if fam else ''),
           st='<p class="book-sub">%s</p>' % e(st) if st else '', checks=''.join('<li>%s<span>%s</span></li>' % (CHECK, c) for c in checks),
           prix=prix(b, lg), buy=acheter(b, lg), acheter=t['acheter'] % prix(b, lg, True), r=r, offre=offre,
           extrait=t['extrait'], note=note(lg), prix_court=prix(b, lg, True), couv=b['couverture'],
           comment='' if re.match(r'\s*<h[1-6]', x['intro']) else '<h2 class="section-title">%s</h2>' % t['comment'],
           intro=x['intro'], nh=t['histoires'] % n, hist=hist,
           apropos='<section class="container book-block"><div class="book-about"><h2 class="section-title">%s</h2>%s</div></section>'
           % (e(apropos.get('titre') or t['apropos']), ''.join('<p>%s</p>' % p for p in apropos.get('texte', []))) if apropos else '',
           final=t['final'] % n, autres_t=t['autres'],
           autres=''.join('<li><a href="%s.html">%s · %s</a></li>' % (o['id'], niv(o, lg), e(o[lg]['titre'])) for o in autres),
           tous=t['tous'], court=t['acheter_court'] % prix(b, lg, True))
    return h + pied(lg, v)


def page_liste(tous, lg, v):
    t, r = T[lg], T[lg]['racine']
    canon = '%s/%s/' % (SITE, t['dir'])
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'ItemList', 'name': t['liste_h1'], 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'url': page_url(b, lg), 'name': b[lg]['titre']}
            for i, b in enumerate(tous)]}, fil_ld(lg)]}
    def carte(b):
        fam = famille(b, lg)
        return '''<li class="book-card"><a class="couv" href="%(id)s.html"><img src="%(r)s%(couv)s" alt="" loading="lazy" width="600" height="900"><span class="ruban">%(offert)s</span></a>
<div>%(fam)s<h3><a href="%(id)s.html">%(titre)s</a></h3><p class="st">%(st)s</p><p class="prix"><b>%(prix)s</b></p>
<div class="actions"><button type="button" class="btn btn-rouge mini" data-histoire="%(pid)s" data-histoire-nom="%(titre)s">%(lire)s</button><a class="btn btn-ghost mini" href="%(id)s.html">%(voir)s</a></div></div></li>''' % dict(
            id=b['id'], r=r, couv=b['couverture'], titre=e(b[lg]['titre']), offert=t['offert_bandeau'],
            fam='<span class="fam">%s</span>' % fam['tag'] if fam else '', pid=pid(b, lg), lire=t['lire'],
            st=e(sous_titre(b, lg)), prix=prix(b, lg, True), voir=t['voir'])
    niveaux = []
    for b in tous:
        if b['niveau'] not in niveaux:
            niveaux.append(b['niveau'])
    cartes = ''.join('<h2 class="book-niveau">%s</h2><ul class="book-grid">%s</ul>\n' % (
        GROUPE[lg].get(n, n), ''.join(carte(b) for b in tous if b['niveau'] == n)) for n in niveaux)
    h = tete(lg, '%s | Pas à Pas FRENCH' % t['liste_titre'], t['liste_lead'], canon,
             '%s/%s/' % (SITE, T['en']['dir']), '%s/%s/' % (SITE, T['fr']['dir']), ld, v)
    h += entete(lg, '%s%s/index.html' % (r, T[T[lg]['autre']]['dir']))
    h += '''<main class="exam-lp book-lp">
<section class="lp-hero"><div class="container"><div class="lp-hero-text">%s
<p class="eyebrow">%s</p><h1>%s</h1><p class="lp-lead">%s</p></div></div></section>
<section class="container book-liste">%s</section>
</main>
''' % (fil(lg), t['serie'], t['liste_h1'], t['liste_lead'], cartes)
    return h + pied(lg, v)


ACCUEIL = {'en': ('index.html', '<a href="#exams">Exams</a>', '<a href="books/index.html">Storybooks</a>',
                   'books/', 'French storybooks', 'All the French storybooks'),
           'fr': (os.path.join('fr', 'index.html'), '<a href="#exams">Examens</a>', '<a href="livres/index.html">Livres d’histoires</a>',
                  'livres/', 'Livres d’histoires', 'Tous les livres d’histoires')}


def accueil(tous, lg):
    """Le lien du menu (une fois) et la liste des livres au pied de la page d'accueil (entre repères)."""
    chemin, apres, lien, base, aria, tous_t = ACCUEIL[lg]
    chemin = os.path.join(ICI, chemin)
    h = open(chemin, encoding='utf-8').read()
    ancien = re.search(r'<a href="%sindex.html">[^<]*</a>' % re.escape(base), h)
    if ancien:                                  # le lien déjà posé prend le nom d'aujourd'hui
        h = h.replace(ancien.group(0), lien, 1)
    else:
        if apres not in h:
            sys.exit('Menu introuvable dans %s : %s' % (chemin, apres))
        h = h.replace(apres, apres + '\n    ' + lien, 1)
    bloc = ('<!-- livres:debut -->\n  <nav class="container exam-links" aria-label="%s"><h4><a href="%sindex.html">%s</a></h4>'
            '<ul>%s</ul></nav>\n  <!-- livres:fin -->' % (aria, base, tous_t, ''.join(
                '<li><a href="%s%s.html">%s · %s</a></li>' % (base, b['id'], niv(b, lg), e(b[lg]['titre'])) for b in tous)))
    if '<!-- livres:debut -->' in h:
        h = re.sub(r'<!-- livres:debut -->.*?<!-- livres:fin -->', lambda m: bloc, h, count=1, flags=re.S)
    elif '<!-- examens:fin -->' in h:
        h = h.replace('<!-- examens:fin -->', '<!-- examens:fin -->\n  ' + bloc, 1)
    else:
        sys.exit('Repère <!-- examens:fin --> introuvable dans %s' % chemin)
    open(chemin, 'w', encoding='utf-8').write(h)


def produits(tous):
    """Une ligne par produit : le serveur lit les prix ligne par ligne (serveur.catalogue)."""
    out = ['// livres:debut — écrit par tools/importer_livres.py d’après l’export de l’atelier (livres_site.py) ;',
           '// ne pas modifier à la main. Livres de lecture : book-<livre> (édition anglaise, site anglais) et',
           '// book-<livre>-fr (édition entièrement française, site fr/), livrés par le serveur depuis stock-prive.',
           'const BOOKS = [']
    for b in tous:
        for lg in ('en', 'fr'):
            x = b[lg]
            out.append('  { id: %s, kind: "book", lang: "%s", book: "%s", level: %s, name: %s, contents: %s, usd: %s, '
                       'xaf: %s, page: "%s", cover: "%s", desc: %s },' % (
                           json.dumps(pid(b, lg)), lg, b['id'],
                           json.dumps(('Storybook · %s' if lg == 'en' else 'Livre d’histoires · %s') % niv(b, lg)),
                           json.dumps(x['titre'], ensure_ascii=False),
                           json.dumps(T[lg]['produit_contenu'] % b['histoires'], ensure_ascii=False),
                           b['usd'], b['xaf'], b['pages'][lg], b['couverture'],
                           json.dumps(sous_titre(b, lg), ensure_ascii=False)))
    out += ['];', 'PRODUCTS.push(...BOOKS);', '// livres:fin']
    return '\n'.join(out)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = sys.argv[1]
    tmp = None
    if src.lower().endswith('.zip'):
        tmp = tempfile.mkdtemp(prefix='livres-')
        with zipfile.ZipFile(src) as z:
            z.extractall(tmp)
        src = tmp
    try:
        data = json.load(open(os.path.join(src, 'livres.json'), encoding='utf-8'))
        tous = data['livres']
        manque = [b['id'] for b in tous if not b.get('xaf')]
        if manque:
            sys.exit('Prix en FCFA absent pour %s : rien n’est importé.' % ', '.join(manque))
        for sous in ('img/books',):
            d = os.path.join(ICI, *sous.split('/'))
            if os.path.isdir(d):
                shutil.rmtree(d)
            shutil.copytree(os.path.join(src, *sous.split('/')), d)
        ech = os.path.join(ICI, 'books', 'samples')     # les extraits publics d'avant (Olivier, 18/12/2026) : retirés
        if os.path.isdir(ech):
            shutil.rmtree(ech)
        for f in sorted(glob.glob(os.path.join(ICI, 'img', 'books', '*.webp'))):
            if rogner_couverture(f):
                print('couverture recadrée (cadre uni enlevé) : %s' % os.path.basename(f))
        v = PE.version()
        for lg in ('en', 'fr'):
            d = os.path.join(ICI, *T[lg]['dir'].split('/'))
            os.makedirs(d, exist_ok=True)
            accueil(tous, lg)                   # d'abord : le pied de page des livres en reprend la liste
            for f in glob.glob(os.path.join(d, '*.html')):
                os.remove(f)
            for b in tous:
                open(os.path.join(ICI, *b['pages'][lg].split('/')), 'w', encoding='utf-8').write(
                    page_livre(b, tous, data.get('auteur', {}), lg, v))
            open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page_liste(tous, lg, v))
        js = os.path.join(ICI, 'js', 'products.js')
        s = open(js, encoding='utf-8').read()
        bloc = produits(tous)
        if '// livres:debut' in s:
            s = re.sub(r'// livres:debut.*?// livres:fin', lambda m: bloc, s, count=1, flags=re.S)
        else:
            s = s.rstrip('\n') + '\n\n' + bloc + '\n'
        open(js, 'w', encoding='utf-8').write(s)
        # comme les autres pages du plan : la date et les deux langues (hreflang, x-default = anglais)
        paires = [('%s/%s/' % (SITE, T['en']['dir']), '%s/%s/' % (SITE, T['fr']['dir']))]
        paires += [(page_url(b, 'en'), page_url(b, 'fr')) for b in tous]
        jour = datetime.date.today().isoformat()
        entree = ('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n'
                  '    <xhtml:link rel="alternate" hreflang="en" href="%s"/>\n'
                  '    <xhtml:link rel="alternate" hreflang="fr" href="%s"/>\n'
                  '    <xhtml:link rel="alternate" hreflang="x-default" href="%s"/>\n  </url>')
        urls = [entree % (en_, jour, en_, fr_, en_) for en_, fr_ in paires] + \
               [entree % (fr_, jour, en_, fr_, en_) for en_, fr_ in paires]
        bloc = '<!-- livres:debut -->\n%s\n  <!-- livres:fin -->' % '\n'.join(urls)
        sm = os.path.join(ICI, 'sitemap.xml')
        s = open(sm, encoding='utf-8').read()
        if '<!-- livres:debut -->' in s:
            s = re.sub(r'<!-- livres:debut -->.*?<!-- livres:fin -->', lambda m: bloc, s, count=1, flags=re.S)
        else:
            s = s.replace('</urlset>', '  ' + bloc + '\n</urlset>', 1)
        open(sm, 'w', encoding='utf-8').write(s)
        print('%d livre(s) importé(s) : %d pages, 2 listes, %d produits, couvertures (cache v=%s).'
              % (len(tous), 2 * len(tous), 2 * len(tous), v))
    finally:
        if tmp:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
