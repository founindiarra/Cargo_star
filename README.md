# CARGO STAR — Application Mobile

Suivi de colis **Chine · Turquie → Afrique de l'Ouest**, avec le Dashboard
Agent intégré. Expo / React Native, routage par fichiers (expo-router).

## Connexion à l'API

L'application ne contient aucun code serveur. Elle parle à l'API qui lui est
dédiée, dans le backend central :

```
Application Mobile  →  api-cargo/api_mobile  →  MySQL
```

L'adresse se règle sans toucher au code, par ordre de priorité :

1. la variable d'environnement `EXPO_PUBLIC_API_URL` (fichier `.env`) ;
2. `expo.extra.apiUrl` dans `app.json` ;
3. la valeur de repli dans `lib/api.ts`.

```
EXPO_PUBLIC_API_URL=https://api-cargo.aeemci-ce.ci/api_mobile
```

L'adresse pointe sur le dossier `api_mobile` — pas sur `api-cargo` lui-même :
`api_web/` sert le Dashboard, `api_mobile/` sert l'application. Les chemins
appelés (`/api/login.php?action=…`) sont ceux de l'ancienne API, inchangés.

### Sur un téléphone physique

`localhost` y désigne le téléphone lui-même : une API servie sur le poste de
développement y est introuvable, et l'application affiche « Serveur
injoignable ». Utiliser l'adresse du poste sur le réseau local — `ipconfig`
la donne — ou celle du serveur :

```
EXPO_PUBLIC_API_URL=http://192.168.1.12:8000/api-cargo/api_mobile
```

Le téléphone doit être sur le même Wi-Fi et le pare-feu laisser passer le
port. `apiUrlWarning()` (dans `lib/api.ts`) signale le cas avant même
d'appeler le serveur, et l'écran d'inscription propose un diagnostic qui
essaie les emplacements plausibles de l'API.

## L'application dit « Serveur injoignable » ?

Avant de toucher au code, lancez le diagnostic **depuis votre poste** — pas
depuis le serveur. Qu'un dossier existe sur le serveur ne prouve pas qu'il
soit servi sur Internet.

```bash
node diagnostic-api.mjs
node diagnostic-api.mjs https://api-cargo.aeemci-ce.ci/api_mobile
```

Aucune dépendance, Node 18 suffit. Le script répond dans l'ordre : DNS,
connexion, certificat HTTPS, emplacement public réel d'`api_mobile`,
exécution du PHP, JSON, MySQL, points d'entrée utilisateurs, en-tête
`Authorization`, CORS — puis nomme la ou les causes.

Il distingue notamment les quatre pannes qui se ressemblent à l'écran :

| Ce que le script montre | Cause |
|---|---|
| `ENOTFOUND` | le sous-domaine n'existe pas côté DNS |
| `ERR_TLS_CERT_ALTNAME_INVALID` | le certificat ne couvre pas ce sous-domaine |
| tout répond 404 | `api_mobile` n'est pas à l'adresse configurée |
| le PHP revient en texte | le serveur n'exécute pas PHP dans ce dossier |

À savoir : « Serveur injoignable » n'apparaît **que** lorsque la requête
n'atteint jamais le serveur, ou dépasse 15 secondes. Un 404, un 500 ou un
mot de passe refusé produisent un autre message. Si vous lisez « Serveur
injoignable », la cause est en amont de PHP.

## Vérification

```bash
npx expo export --platform web
npx serve -s dist -l 4190
node verify-mobile.mjs        # 44 contrôles
```

Le parcours ouvre l'application pour de vrai, navigue **en touchant
l'interface** comme sur un téléphone, et contrôle chaque écriture par une
requête SQL directe — pas par l'API qui vient de l'écrire. Il vérifie aussi
qu'aucune requête ne part encore vers l'ancienne API.

Playwright n'est pas une dépendance du produit : `npm i -D playwright` avant
de lancer le parcours.

---

## Expo — aide-mémoire

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
