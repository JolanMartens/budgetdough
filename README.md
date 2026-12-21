# Weekly budget

## Set up Firebase (once)
At https://console.firebase.google.com:
1. Create a project. The free Spark plan is enough.
2. Authentication > Sign-in method: turn on **Email/Password**.
3. Firestore Database: create a database in production mode. Pick a location in Europe.
4. Project settings > Your apps: add a **Web app** (the `</>` icon). You don't need to copy the code it shows; the app finds it by itself.

## Put it online
Needs Node.js. In this folder:

    npx firebase-tools login
    npx firebase-tools deploy --project YOUR-PROJECT-ID

This uploads the app and the rules that keep each account's data private. Open the Hosting URL it prints on each phone and add it to the home screen.

## Updates
Every push to `main` puts the app online by itself (GitHub Actions). Only after a change to `firestore.rules` you need to run the deploy command above.

## Good to know
- The app goes to https://budgetdough.web.app. That name is set as `site` in `firebase.json`.
- Without steps 2 to 4 the app may still open, but it won't log in or sync.
- Anyone who has the link can make an account. They can never see your data. To stop new accounts once you both have one: Authentication > Settings > User actions, turn off "Enable create (sign-up)".
- `public/cloud.js` is built from `src/cloud.js` with the Firebase SDK (v12.19.0) inside.
