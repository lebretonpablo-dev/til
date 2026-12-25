# Til

Une extension Chrome pour apprendre une langue avec les vidéos YouTube que tu aimes déjà. [Read in English](README.md)

![Le dictionnaire sur un sous-titre YouTube](docs/youtube.fr.png)

- **Sous-titres cliquables.** Passe la souris sur un mot pour voir ce qu'il veut dire dans cette phrase, puis enregistre-le.
- **La traduction quand il faut.** Elle reste cachée jusqu'au survol ou à la pause : tu essaies d'abord de comprendre.
- **Répétition espacée.** Les mots reviennent juste avant l'oubli (algorithme FSRS) et c'est toi qui les écris.
- **Un tutoriel et des conseils.** Une copie interactive du lecteur explique chaque bouton, et une page donne des conseils pour mieux apprendre, avec les études en lien.
- **Un quokka te tient compagnie.** Il joue, rit, bâille, s'endort quand tu pars et réagit à tes réponses. Tu peux le chatouiller, le déplacer, le renommer ou le cacher.
- **30 langues**, dans toutes les combinaisons.

## Pourquoi

La plupart des extensions qui affichent deux sous-titres à la fois sont payantes, et elles s'arrêtent à la traduction : rien n'aide à retenir les mots. Til est gratuit et ajoute un carnet qui fait revenir chaque mot au bon moment, en s'appuyant sur la recherche sur la mémoire.

## Installer

Til est une extension de navigateur pour ordinateur. Elle est faite pour **Chrome** et n'est pas encore sur le Chrome Web Store, donc on l'ajoute à la main. Il faut environ deux minutes.

1. Clique sur le bouton vert **Code** en haut de cette page, puis sur **Download ZIP**.
2. Décompresse le fichier et range le dossier à un endroit où tu le garderas. Si tu le supprimes ou le déplaces, Til ne marche plus.
3. Ouvre `chrome://extensions` dans un nouvel onglet.
4. Active le **Mode développeur** (en haut à droite).
5. Clique sur **Charger l'extension non empaquetée** et choisis le dossier qui contient le fichier `manifest.json`.
6. Choisis tes deux langues dans la page qui s'ouvre.

Ouvre ensuite une vidéo YouTube qui a des sous-titres dans la langue que tu apprends, et clique sur **Apprendre**, en haut à gauche du lecteur.

Pour garder Til sous les yeux, clique sur l'icône de puzzle à côté de la barre d'adresse, puis sur l'épingle à côté de Til.

### Autres navigateurs

| Navigateur | Ça marche ? | Page à ouvrir à l'étape 3 |
|---|---|---|
| Microsoft Edge | Devrait marcher, mêmes étapes (pas testé) | `edge://extensions` |
| Brave | Devrait marcher, mêmes étapes (pas testé) | `brave://extensions` |
| Opera | Devrait marcher, mêmes étapes (pas testé) | `opera://extensions` |
| Vivaldi | Devrait marcher, mêmes étapes (pas testé) | `vivaldi://extensions` |
| Firefox, Safari | Non | |
| Téléphones et tablettes | Non | |

La traduction gratuite sans IA est une fonction de Chrome. Si elle manque dans ton navigateur, ajoute une clé d'IA (certaines sont gratuites, voir plus bas).

## Choisir son IA (facultatif)

Sans IA, Chrome traduit gratuitement les sous-titres et les mots (sur ordinateur, Chrome 138 ou plus récent, pour la plupart des langues). Avec une IA, tu as en plus le dictionnaire complet et une phrase nouvelle à chaque révision.

Google Gemini et Groq ont une offre gratuite, OpenRouter donne quelques requêtes gratuites par jour, et OpenAI, Claude, Mistral, DeepSeek et Grok se paient à l'usage (décembre 2026). Un guide t'amène sur la bonne page et vérifie la clé pour de vrai dès que tu la colles.

Les clés restent dans ton navigateur et ne sont envoyées qu'à l'IA concernée, avec les mots et les sous-titres à traduire. Il n'y a ni serveur ni pistage. Avec les offres gratuites, tes textes peuvent servir à améliorer l'IA.

![Le carnet](docs/notebook.fr.png)

![Le tutoriel des boutons](docs/tour.fr.png)

## Quand quelque chose change

Si un modèle est retiré, Til en choisit un autre, bon marché, et te prévient. Si une IA ne répond plus, il utilise tes autres clés si tu l'as accepté, puis la traduction de Chrome. Si YouTube bloque les sous-titres, il essaie trois méthodes, et tu peux charger un fichier `.srt` ou `.vtt`. Dans les réglages, **Vérifier que tout marche** teste chaque partie.

**Mettre à jour Til :** télécharge le nouveau ZIP, remplace les fichiers dans ton dossier, puis clique sur la flèche de rechargement dans `chrome://extensions`. Tes mots sont conservés.

## Limites

- La vidéo doit avoir des sous-titres, même automatiques, dans la langue apprise.
- YouTube peut changer son lecteur à tout moment, ce qui peut casser les sous-titres.
- Le cours de conjugaison n'existe que pour le portugais du Brésil expliqué en espagnol. Dans les autres langues, les verbes s'apprennent comme les autres mots.
- L'IA peut se tromper, surtout pour les mots rares et les langues moins répandues.

L'organisation du code et les tests sont décrits dans le [README en anglais](README.md).

Projet personnel et éducatif, sans lien avec YouTube ni avec une entreprise d'IA. L'idée, les choix et les tests sur de vraies vidéos sont de moi ; presque tout le code a été écrit par l'IA (Claude, d'Anthropic). [Licence MIT](LICENSE).
