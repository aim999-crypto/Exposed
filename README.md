# EXPOSED — setup (works entirely from an Android phone)

Share links look like: `https://USERNAME.github.io/exposed/#/expose/mahfuz-k3x9q`
(`#/` routing is used because GitHub Pages has no server rewrites.)

## 1. Firebase (console.firebase.google.com, in Chrome)
1. **Add project** → any name.
2. **Build → Authentication → Get started → Anonymous → Enable.** (Gives each creator a private ID for edit/delete rights.)
3. **Build → Firestore Database → Create database** (production mode). Open **Rules**, paste, **Publish**:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /profiles/{id} {
      allow get: if resource.data.published == true
        && (resource.data.expiresAt == null || resource.data.expiresAt > request.time);
      allow list: if request.auth != null && resource.data.ownerId == request.auth.uid;
      allow create: if request.auth != null
        && request.resource.data.ownerId == request.auth.uid
        && request.resource.data.consent == true
        && request.resource.data.entries.size() <= 60;
      allow update: if request.auth != null && resource.data.ownerId == request.auth.uid
        && request.resource.data.ownerId == resource.data.ownerId;
      allow delete: if request.auth != null && resource.data.ownerId == request.auth.uid;
    }
  }
}
```
4. **Build → Storage → Get started.** New projects need the **Blaze (pay-as-you-go) plan** for Storage; small usage stays inside the free quota. Rules tab, paste, **Publish**:
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /photos/{uid}/{file} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == uid
        && request.resource.size < 2 * 1024 * 1024
        && request.resource.contentType.matches('image/.*');
      allow delete: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
**No Blaze?** In `script.js` set `USE_STORAGE = false`. The compressed photo is then saved inside Firestore (free Spark plan) and everything else works the same.
5. **Project settings (gear) → Your apps → Web (`</>`) → register** → copy the `firebaseConfig` values into the top of `script.js`.
6. **Authentication → Settings → Authorized domains → Add** `USERNAME.github.io`.

## 2. GitHub Pages from your phone
1. Sign in at github.com (Chrome → "Desktop site" if needed) → **New repository** named `exposed`, **Public**.
2. **Add file → Upload files** → upload `index.html`, `style.css`, `script.js` → **Commit**.
3. **Settings → Pages → Source: Deploy from a branch → main / (root) → Save.**
4. After ~1 minute your site is live at `https://USERNAME.github.io/exposed/`.
5. To edit config later: open `script.js` in the repo → pencil icon → edit → Commit.

## 3. Using it
Fill the form, add a photo, tick both confirmations, **Generate Expose**. Use **My Files** to open, copy, share (WhatsApp / system share sheet) or delete. Delete removes the Firestore record and photo, so the link stops working.

## Notes
- Creator identity is an anonymous login tied to that browser. Clearing site data or switching browsers loses access to "My Files" (links keep working).
- Every public page carries a non-removable "fictional satire" label. Only use photos of friends who agreed to the joke.
