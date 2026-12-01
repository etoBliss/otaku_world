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

In Firebase Console, enable **Authentication → Sign-in method → Email/Password** and **Google**. Add your local and deployed website domains to **Authorized domains**. Create a **Cloud Firestore** database and manage its rules in Firebase Console. This repository does not contain or deploy a Firestore rules file.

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

The vault starts empty and private. Its records are saved to `users/{uid}/appData/state`; no demo titles or example friend profiles are inserted. Public profiles are written only from a user’s account and are excluded from discovery while private. The Profile page shows whether the public-profile document synced successfully. Publishing replaces that public document with the current allowlisted fields, which also clears obsolete fields from earlier schema versions. For publishing to work, the active Firebase rules must allow an owner to create and update their validated `publicProfiles/{uid}` document, and allow signed-in users to read profiles whose visibility is `public`. Removing a rules file from this repository does not change rules already published in Firebase Console. Even after making a profile public, members must choose **Share on profile** on individual vault titles before those title names appear to others. A post is visible in the community only after it is explicitly shared; public posts remain in the feed if the profile is later made private.

## 3. Populate the recommendation catalog

The recommendations page reads real documents from the Firestore `titles` collection. Add curated catalog records in Firebase Console or through a trusted admin process. The browser app cannot create or change catalog records. Use this structure:

```json
{
  "title": "A real anime, manga, or book title",
  "type": "Anime",
  "imageUrl": "https://...",
  "icon": "wand",
  "tone": "lavender",
  "tags": "Fantasy · Mystery · Slow-burn",
  "vibe": [55, 72, 78, 35, 24],
  "source": "Official publisher or service name",
  "externalUrl": "https://anilist.co/anime/...",
  "total": 24
}
```

Use `Anime`, `Manga`, or `Book` for `type`. The `vibe` array must have five numbers from 0 to 100 in this order: **Dark, Slow-burn, Twists, Wholesome, Action**. `imageUrl` supplies the cover artwork; `icon`, `tone`, `tags`, `source`, `externalUrl`, and `total` are other optional display fields. Without a five-number `vibe` array, a title is not scored or shown as a recommendation. The generated catalog links to AniList or Open Library title records; it does not link to streams or host copyrighted content.

### Curated catalog import

The checked-in `data/title-catalog.json` contains 100 sourced titles (40 anime, 40 manga, 20 books), including cover URLs, title links, tags, and five computed mood scores. Anime and manga metadata and covers come from the [AniList GraphQL API](https://docs.anilist.co/guide/graphql/); book records and cover IDs come from [Open Library Search](https://openlibrary.org/developers/api). The five mood scores are an editorial estimate derived from each record’s genres/tags or subjects, not a score supplied by those catalogs.

To refresh the data from the public catalogs, run `npm run catalog:build`. To upload the records, use a trusted service account with Firestore write access and keep its JSON key outside the repository:

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = 'C:\secure\otaku-firestore-seed.json'
npm run catalog:seed
```

The import script upserts stable document IDs into `titles`; it does not delete other catalog documents. The app’s Firestore rules intentionally deny client-side catalog writes, so do not loosen those rules just to seed this collection. Do not commit or paste the service-account key.

## 4. Privacy and deployment notes

- A private vault is never made readable to other accounts by the rules.
- The privacy switch controls discovery of the profile. Sharing a feed post is a separate, explicit action.
- Firebase web configuration belongs in the deployment environment as `VITE_FIREBASE_*` variables. Firebase web API keys identify the project; Firestore Security Rules and Authentication domain restrictions protect the data.
- Publish the rules before testing sign-in and saving. If access is denied, check the Firebase Console rule deployment and browser console.
- The catalog is currently curated by an administrator. Live external anime/book catalog APIs are not configured.

