# Dar Accueil (DarHome)

Écran d'accueil pour TV Android / Google TV, sans pub et léger. Il fait 4 styles au choix, w kol style fih: horloge, date hégirienne, horaires de prière (Tunisie), météo, tes applis, w écran de veille.

## Les styles (Réglages → « Style de l'accueil »)
- **Cinéma:** el fond ya5ou couleur el app, carte kbira, w rangée de cartes. Fiha zeda carte « Ma journée ».
- **iPhone / Apple TV:** widgets en verre, dock, 6 fonds d'écran, w mode clair/sombre automatique.
- **Couleurs vives:** 4 thèmes (Corail, Lagon, Fuchsia, Citron).
- **Tunisie:** bel 3arbi, b zellij w ezra9 mta3 el lil.

El medina, el format, el 3asr, les apps w el veille yetsajjlou marra wa7da l'kol les styles.

## L'écran de veille (Réglages → Écran de veille)
- **Vidéos (Nature & ciel):** vidéos 7a9i9iyin (time-lapse, nuages, couchers de soleil, nchoum) men Wikimedia Commons. L'app ta5ou el version 720p bech tkoun 5fifa. Lazemhom Internet; ken ma 5edmouch, el veille ywalli lel photos.
- **Photos:** tsawer 7a9i9iyin men Wikimedia Commons (featured pictures, licences libres): Nature, Espace & villes, Voitures. Lazemhom Internet. Kol 20 tsénya taswira jdida b zoom lent, w esm el photographe w el licence fel coin.
- **Animées:** 20 animation dessinées (Voitures, Moderne, Classique, Nature, IA). Ken ma fammech Internet, el veille ywalli wa7dou lel animations.

## 5fifa w bla lag
- Ki t7ell app o5ra, l'accueil yo99ef el kol (les animations, el sa3a, el veille) w y5alli el priorité lel app.
- La liste mta3 les apps w les icônes yet7assbou marra wa7da w yo93dou fel mémoire, donc ki terja3 lel accueil yetla3 fissa3.
- Ki el télé ti7taj mémoire, l'app tfarragh el cache mte3ha.
- El veille ya3mel 30 image fel tsénya, b résolution mna9sa.

## Win el fichiers?
`app/src/main/assets/`:
- **index.html:** y7ell el style elli 5tartou.
- **cinema.html, iphone.html, vif.html, tunisie.html:** les 4 styles.
- **saver.js:** l'écran de veille (les animations fel liste `SC_NEW`, `SC_MOD`, `SC_CLA`; les catégories mta3 les photos fel objet `PH_F`).
- **shared.js:** les réglages partagés w la liste mta3 les styles.

## Kifech ta3mel APK 3al PC
1. **Sobb Android Studio** (b-blech) men developer.android.com/studio.
2. **A7ell el projet:** fasa5 `DarHome.zip`, w fi Android Studio a3mel **File → Open**, w 5tar el dossier `DarHome`.
3. **Stanna el sync:** "Gradle sync" ykammel. Awwel marra lazem Internet, w ya5ou 5–10 d9aye9.
4. **A3mel el build:** **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
5. **Lawwej 3al APK:** enzel 3la « locate ». El fichier esmou `app/build/outputs/apk/debug/app-debug.apk`.

## Kifech tsobbou 3al télé
1. **7ott el APK fel télé:** b clé USB, wala b app « Send Files to TV » men tilifounek.
2. **Sobbou:** a3ti autorisation « sources inconnues » lel app elli tsobb biha, w ba3d ma tkammel rajja3ha OFF.
3. **Bouton Home:** sobb **Button Mapper** w 5allih y7ell « Dar Accueil ».

## Zouz versions
- **app-debug.apk (Dar Accueil):** el version el 3adiya. Tetsabb 3adi, w ma tetblokach.
- **app-auto.apk (Dar Accueil Auto):** fiha zeda service d'accessibilité y7ell Dar Accueil wa7dou ki tchaal el télé wala tenzel Home. Google Play Protect yebloki ay app msobba men barra el Play Store w fiha accessibilité, donc lazem tteffi Play Protect waqt l'installation (Play Store → profil → Play Protect → ⚙ → « Analyser les applis » OFF), w ba3d trajja3ou ON. Ba3d el installation: Réglages → « Ouvrir au démarrage de la TV » → activer el service.

## Écran de veille mta3 Android
El APK fih zeda « Dar — Écran de veille ». Ken el télé t5allik t5ayyer: Paramètres → Système → Écran de veille. Fi Google TV barcha marrat el choix hedha mich mawjoud. Ken ta3ref ADB, tnajjem t7ottou b:
`adb shell settings put secure screensaver_components tn.dari.home/.DarDream`
