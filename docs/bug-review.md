# Uplift bug review

Review branch `fix/reported-bugs` against `origin/main`. The local preview on `local/demo-login` adds a development-only **Continue as demo user** button. That button stays off the review branch.

Open [Account](http://127.0.0.1:3100/account). If asked, continue as the demo user. Use a disposable photo, a small PDF and a plain UTF-8 text file. Messages and downloads use browser storage. Nothing is delivered to a real maker. Use a separate browser profile for a fresh demo without clearing your usual browser data.

## Test the changes

| Where | Try | Pass when |
| --- | --- | --- |
| [Inez chat](http://127.0.0.1:3100/messages/inez) | Type a caption, select a photo with **+**, wait, replace it, remove it, then pick it again. | You see the actual thumbnail. No bubble appears until you submit. Removing the photo keeps the caption. **Send** creates one bubble with both. |
| Same chat | Try a PDF and a TXT separately. Remove one, attach again, then send. Try an empty file or a document over 1 MiB. | You see the filename before sending and a download link afterwards. Invalid files show an error without sending anything. Photos are resized separately. |
| Same chat | Type a draft, tap one quick question, then type another suggested question with different case and punctuation. Send it and reload. | Tapping a question sends it once and keeps your unrelated draft. Asked questions disappear. Suggestions depend on the maker and product, and pause while a file is staged. |
| [Messages](http://127.0.0.1:3100/messages) | Open and close a photo-heavy chat several times. Scroll through a long thread. | The newest message is reachable, older bubbles fade at the edges, the composer stays visible, and the inbox stays responsive. Try on a narrow phone too. |
| [Account](http://127.0.0.1:3100/account) | Tap the camera, choose a photo and dismiss the preview. Repeat and save. Reload, replace, then remove and save. | Dismissing keeps the previous picture. Saving keeps a small square crop on the buyer profile. Removing restores the initial. |
| Phone navigation | From **For you**, tap **Messages**, open a conversation, then go back. Switch to **Search** and **Profile**. | The four tabs have equal space. Messages alone is highlighted in the inbox. The unread dot follows unread conversations. The composer has the bottom of the screen to itself inside a conversation. |
| Account | Check that **Your orders** matches the other profile labels. Expand **Your orders** and collapse it again. Open the [demo receipt](http://127.0.0.1:3100/checkout/done?g=g-1042) and tap **Track my order**. | Normal profile visits start with a compact order count. Tracking opens the list with order details available. |
| Account and Messages | On desktop, click the order count first. Check that the profile menu has no Messages row. Open Following and Saved from Account, using the back arrow each time. Open Messages from the bottom bar or desktop header and go back. Then open Messages → Custom requests → Following and go back. | You return to the screen you came from, including Messages on the last trip. |
| [For you](http://127.0.0.1:3100/) | On desktop use a mouse wheel, trackpad and Page Down/Up. Reverse at the ends. Shorten the window and scroll the details panel. Try swiping on a phone. | Each gesture settles on one maker. The photo and details line up under the header. Scrolling inside a long panel lets you reach its contents before advancing. |
| [Your taste](http://127.0.0.1:3100/welcome/taste) | Pick two categories as soon as the screen opens, submit, and revisit. Try **Skip** separately. | Early taps remain selected. Submit opens the feed once. Skip keeps your previous choices. |

For a second-account check, sign out, sign in with a different demo email and the local demo code `123456`, then switch back. New chat messages and profile photos should stay with their respective accounts. Older, shared demo history has no reliable owner, so it remains separate. Only use sample data. Local storage is device-specific and anyone with access to the browser profile can inspect it.

## Examine the patch

Run these in the repository. No branch switch is needed for review.

```sh
git log --oneline origin/main..fix/reported-bugs
git diff --stat origin/main...fix/reported-bugs
git diff origin/main...fix/reported-bugs -- 'app/(site)/messages' lib/data/mock.ts lib/chatFiles.ts
git diff --stat fix/reported-bugs local/demo-login
```

The last comparison should show only the two local sign-in files. To restart the preview from this checkout, use `git switch local/demo-login` with a clean tracked working tree, then `WATCHPACK_POLLING=1500 npm run dev -- --hostname 127.0.0.1 --port 3100`. Use the no-backend configuration for the demo.

## Repeat the automated checks

Use Node 22.20 or newer. Run the build separately with the dev server stopped because both use the same Next.js output directory.

```sh
node --experimental-strip-types --test scripts/test-chat-files.mts scripts/test-chat-suggestions.mts scripts/test-personal.mts
bash scripts/test-chat-storage.sh
bash scripts/test-emails.sh
npm run build
```

## Feedback

For a failure, share the page, device, browser, exact steps, expected result and actual result. For lag, include whether it was the first visit or a repeat visit, and whether you used a wheel, trackpad or touch. A short screen recording helps with scroll issues. Flag anything that feels awkward even if it technically passes.

The performance improvement measured locally covers reading chat history with attachments. Live account sync, real device input and production network latency still need separate verification.
