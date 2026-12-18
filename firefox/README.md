# Firefox edition

For a ready-to-load copy, download [Vazhe-Firefox.zip](https://github.com/Ali91154216138/Vazhe/releases/download/v5.0.3/Vazhe-Firefox.zip).

To assemble the same extension from source, copy the [Vazhe folder](../Vazhe/) to a new directory. In that copy, remove `potplayer.js` and replace `manifest.json`, `popup.html`, `background.js` and `README.txt` with the four files here. All other files are shared.

In Firefox 140 or later, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on** and choose the new directory’s `manifest.json`. Temporary add-ons must be loaded again after each restart.
