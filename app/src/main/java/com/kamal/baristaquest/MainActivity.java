package com.kamal.baristaquest;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.pm.PackageManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.widget.Toast;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.OutputStream;

/**
 * Barista Quest inside a WebView.
 *
 * The page is served over https://appassets.androidplatform.net/ rather than
 * file:///android_asset/. That matters: on a file:// page the origin is opaque, and
 * IndexedDB — where the app keeps its photos and video clips — is unreliable or absent.
 * A real https origin makes localStorage and IndexedDB behave exactly as they do in a browser.
 */
public class MainActivity extends Activity {

    /** Read by Reminder: no notification while the user is already looking at the app. */
    static volatile boolean foreground = false;

    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int FILE_REQ = 42;

    private WebView web;
    private WebViewAssetLoader loader;
    private ValueCallback<Uri[]> fileCb;
    private Uri cameraOut;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Reminder.ensureChannel(this);

        loader = new WebViewAssetLoader.Builder()
                .setDomain("appassets.androidplatform.net")
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        // The page is ~500 KB. Letting the WebView save its state put the whole page in the
        // instance Bundle and tripped Android's 1 MB limit; the page keeps its own data anyway.
        web.setSaveEnabled(false);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            /** Keep our own pages inside the app; send everything else (video links) to the browser. */
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.toString().startsWith(ORIGIN)) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception ignored) {
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                return openChooser(p);
            }
        });

        // Settings -> Export hands us a data: URL; a WebView does nothing with a download
        // on its own, so write it into the phone's Downloads folder ourselves.
        web.setDownloadListener((url, agent, disposition, mime, size) -> saveDownload(url));

        web.addJavascriptInterface(new Bridge(this), "BQNative");
        web.loadUrl(ORIGIN + "/index.html");

        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
        }
    }

    /** Writes a data: URL the page asked to download into Downloads/BaristaQuest. */
    private void saveDownload(String url) {
        new Thread(() -> {
            String msg;
            try {
                int comma = url.indexOf(',');
                if (!url.startsWith("data:") || comma < 0) throw new IllegalArgumentException("not a data url");
                byte[] bytes = Base64.decode(url.substring(comma + 1), Base64.DEFAULT);

                String name = "barista-quest-backup-" + System.currentTimeMillis() + ".json";
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                cv.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                Uri item = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (item == null) throw new IllegalStateException("no download slot");
                try (OutputStream os = getContentResolver().openOutputStream(item)) {
                    if (os == null) throw new IllegalStateException("no stream");
                    os.write(bytes);
                }
                msg = "Saved to Downloads: " + name;
            } catch (Throwable t) {
                msg = "Could not save the backup";
            }
            final String out = msg;
            runOnUiThread(() -> Toast.makeText(this, out, Toast.LENGTH_LONG).show());
        }).start();
    }

    /**
     * Builds the picker for an <input type="file">.
     *
     * The photo feature uses accept="image/*" capture="environment", so for those we put the
     * camera first and keep the gallery alongside it. Without this the WebView only ever opens
     * the document browser and you can never shoot a cup directly.
     */
    private boolean openChooser(WebChromeClient.FileChooserParams p) {
        String[] accept = p.getAcceptTypes();
        String type = "*/*";
        if (accept != null) {
            for (String a : accept) {
                if (a == null || a.isEmpty()) continue;
                if (a.startsWith("image/")) { type = "image/*"; break; }
                if (a.startsWith("video/")) { type = "video/*"; break; }
                if (a.contains("json")) { type = "application/json"; }
            }
        }

        Intent content = new Intent(Intent.ACTION_GET_CONTENT);
        content.addCategory(Intent.CATEGORY_OPENABLE);
        content.setType(type);

        Intent capture = null;
        cameraOut = null;
        if ("image/*".equals(type)) capture = imageCapture();
        else if ("video/*".equals(type)) capture = new Intent(MediaStore.ACTION_VIDEO_CAPTURE);

        Intent chooser = Intent.createChooser(content, "Barista Quest");
        if (capture != null) {
            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{capture});
        }

        try {
            startActivityForResult(chooser, FILE_REQ);
            return true;
        } catch (Exception e) {
            fileCb = null;
            return false;
        }
    }

    /** Camera intent writing a full-size photo into our own files, shared through the FileProvider. */
    private Intent imageCapture() {
        try {
            File dir = new File(getFilesDir(), "shots");
            if (!dir.exists() && !dir.mkdirs()) return null;
            File out = new File(dir, "shot_" + System.currentTimeMillis() + ".jpg");
            cameraOut = FileProvider.getUriForFile(this, getPackageName() + ".files", out);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(MediaStore.EXTRA_OUTPUT, cameraOut);
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            return i;
        } catch (Exception e) {
            cameraOut = null;
            return null;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != FILE_REQ || fileCb == null) return;

        Uri picked = null;
        if (res == RESULT_OK) {
            if (data != null && data.getData() != null) {
                picked = data.getData();
            } else if (data != null && data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                picked = data.getClipData().getItemAt(0).getUri();
            } else {
                // the camera app returns no data: the photo went to the URI we handed it
                picked = cameraOut;
            }
        }
        cameraOut = null;
        fileCb.onReceiveValue(picked != null ? new Uri[]{picked} : null);
        fileCb = null;
    }

    /** Back goes back through the app's own screens before it leaves. */
    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        if (web != null) web.onResume();
    }

    @Override
    protected void onPause() {
        foreground = false;
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
    }
}
