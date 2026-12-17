# Focus tools

[Back to the user guide](USER_GUIDE.md)

## Brave and Chrome on desktop

1. Open **Focus → Set up website blocker** and download the v2 extension. Extract it to a folder you can keep. Developers can use the repository’s [extension folder](../extension/) directly.
2. Open `brave://extensions` or `chrome://extensions`. Enable Developer mode, choose **Load unpacked** and select the folder containing `manifest.json`.
3. Pin **Daybloom · Focus break**. Enter one domain per line, such as `youtube.com`. Leave **Follow my Daybloom focus timer** checked and save.
4. Refresh Daybloom. Check for **Auto-block ready**. Start focus and try opening a selected domain in a new tab. Pause and reload it. It should open normally.

The extension blocks new top-level page loads in that browser profile. Close existing distracting tabs. Resume starts blocking again. Reset and both break lengths release the block. When the Daybloom tab closes, an extension alarm releases the block at the scheduled finish. **End early** skips the current block.

To upgrade v1, replace the files in the original extension folder, reload its card on the extensions page and refresh Daybloom.

## iPhone with Shortcuts

1. In **Focus → iPhone app blocker**, create and copy a private link. Anyone with the link can check whether your timer is active. Never share it in screenshots. If exposed, disconnect it in Daybloom and replace it in Shortcuts.
2. In **Shortcuts → Automation → + → App → Choose**, select distracting apps. Leave your Daybloom browser unchecked. Choose **Is Opened** and **Run Immediately**, then **Next** and a blank automation or new shortcut.
3. Search for **URL** and paste the link in its address field. Add **Get Contents of URL**. If the URL field is faded, tap it, choose **Select Variable** and select the URL output under the first action. Keep the GET method.
4. Add **Get Text from Input** using the previous action’s output. Add **If**. Select the Text result as the first field. Set the comparison to **is** and type `FOCUS` in the field after it.
5. Drag **Go to Home Screen** inside If, above Otherwise. Leave Otherwise empty and save.

```text
URL  [your private link]
Get contents of [URL]
Get text from [Contents of URL]
If [Text] is FOCUS
    Go to Home Screen
Otherwise
End If
```

Start focus in the same account on your phone or laptop. Wait for sync, then open a selected app. Allow the connection if prompted. During focus you should return home. Pause and reopen the same app to verify that it stays open.

| Symptom | Fix |
| --- | --- |
| No URL Specified | Connect the second action to the first URL output or paste the private link directly into the second action. |
| If FOCUS is anything | Use the Get Text output on the left. Tap **anything** after **is** and enter `FOCUS`. |
| DISCONNECTED | Replace the invalid or revoked link. Check that you copied the whole address. |
| FREE during focus | Check the account and internet connection. Wait for timer sync and try again. |

This automation checks on app open or return to the foreground. An app can appear briefly. The automation cannot close an app already in use or mute notifications.

## Deploying a different hostname

Update the exact HTTPS origin in `extension/manifest.json` and `extension/worker.js`. Package the five files in the root of `src/blocker.zip` before rebuilding. On Windows with tar available, run this from the repository root.

```powershell
tar -a -cf src/blocker.zip -C extension manifest.json timer.js popup.html popup.js worker.js
node scripts/build.mjs
```

Reload the unpacked extension and check both the active timer and break transitions on the new origin. Each iPhone needs a link created on the new deployment.
