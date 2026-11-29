# Otaku World Firebase setup

## 1. Add your Firebase web app settings

Fill in the blank values in `.env.local` at the project root. Do not commit that file. `.env.example` lists the same variable names.

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

In Firebase Console, enable **Authentication → Sign-in method → Email/Password** and **Google**. Add your local and deployed website domains to **Authorized domains**. Create a **Cloud Firestore** database and publish the rules in `firestore.rules`.

Restart the local website after editing environment settings:

```sh
npm run dev
```

## 2. Firestore data used by the app

The screens subscribe to Firestore, so changes appear as snapshots arrive without refreshing the page.

| Path | Who can read it | What it stores |
| --- | --- | --- |
| `users/{uid}` | That account only | Firebase account profile |
| `users/{uid}/appData/state` | That account only | Vault items, five mood values, profile privacy, followed user IDs |
| `titles/{titleId}` | Signed-in accounts | Curated recommendation catalog; client writes are denied |
| `publicProfiles/{uid}` | Owner, or signed-in users when visibility is `public` | Opt-in profile, mood vector, and up to 10 shared title names |
| `activity/{postId}` | Signed-in accounts | User-authored community posts |
| `activity/{postId}/reactions/{uid}` | Signed-in accounts | One reaction per account per post |
| `activity/{postId}/comments/{commentId}` | Signed-in accounts | Short user comments |

The vault starts empty and private. Its records are saved to `users/{uid}/appData/state`; no demo titles or example friend profiles are inserted. Public profiles are written only from a user’s account and are excluded from discovery while private. Even after making a profile public, members must choose **Share on profile** on individual vault titles before those title names appear to others. A post is visible in the community only after it is explicitly shared; public posts remain in the feed if the profile is later made private.

## 3. Populate the recommendation catalog

The recommendations page reads real documents from the Firestore `titles` collection. Add curated catalog records in Firebase Console or through a trusted admin process. The browser app cannot create or change catalog records. Use this structure:

```json
{
  "title": "A real anime, manga, or book title",
  "type": "Anime",
  "icon": "wand",
  "tone": "lavender",
  "tags": "Fantasy · Mystery · Slow-burn",
  "vibe": [55, 72, 78, 35, 24],
  "source": "Official publisher or service name",
  "externalUrl": "https://official.example/title-page",
  "total": 24
}
```

Use `Anime`, `Manga`, or `Book` for `type`. The `vibe` array must have five numbers from 0 to 100 in this order: **Dark, Slow-burn, Twists, Wholesome, Action**. `icon`, `tone`, `tags`, `source`, `externalUrl`, and `total` are optional display fields. Without a five-number `vibe` array, a title is not scored or shown as a recommendation. Use official destination URLs for `externalUrl`; without one, the app does not show an outbound button.

## 4. Privacy and deployment notes

- A private vault is never made readable to other accounts by the rules.
- The privacy switch controls discovery of the profile. Sharing a feed post is a separate, explicit action.
- Firebase web configuration belongs in the deployment environment as `VITE_FIREBASE_*` variables. Firebase web API keys identify the project; Firestore Security Rules and Authentication domain restrictions protect the data.
- Publish the rules before testing sign-in and saving. If access is denied, check the Firebase Console rule deployment and browser console.
- The catalog is currently curated by an administrator. Live external anime/book catalog APIs are not configured.

