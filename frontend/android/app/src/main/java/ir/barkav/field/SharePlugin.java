// FD-07s: Android share intake; content grants are consumed immediately into private cache.
package ir.barkav.field;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.UUID;

@CapacitorPlugin(name = "FieldShare")
public class SharePlugin extends Plugin {
    private static final long LIMIT = 15L * 1024 * 1024;
    private JSObject pending;

    @Override public void load() { receive(getActivity().getIntent()); }
    @Override protected void handleOnNewIntent(Intent intent) { receive(intent); }

    private synchronized void receive(Intent intent) {
        if (intent == null || !(Intent.ACTION_SEND.equals(intent.getAction()) || Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction()))) return;
        ArrayList<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
            ArrayList<Uri> multiple = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (multiple != null) uris.addAll(multiple);
        } else {
            Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri != null) uris.add(uri);
        }
        JSObject result = new JSObject();
        JSArray files = new JSArray();
        ArrayList<File> copies = new ArrayList<>();
        long total = 0;
        try {
            for (Uri uri : uris) {
                if (!"content".equals(uri.getScheme())) throw new Exception();
                String name = "file";
                long size = -1;
                try (Cursor cursor = getContext().getContentResolver().query(uri, null, null, null, null)) {
                    if (cursor != null && cursor.moveToFirst()) {
                        int n = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                        int s = cursor.getColumnIndex(OpenableColumns.SIZE);
                        if (n >= 0 && !cursor.isNull(n)) name = cursor.getString(n);
                        if (s >= 0 && !cursor.isNull(s)) size = cursor.getLong(s);
                    }
                }
                if (size > LIMIT - total) { result.put("tooBig", true); break; }
                File copy = new File(getContext().getCacheDir(), "share-" + UUID.randomUUID());
                copies.add(copy);
                long actual = 0;
                try (InputStream in = getContext().getContentResolver().openInputStream(uri); FileOutputStream out = new FileOutputStream(copy)) {
                    if (in == null) throw new Exception();
                    byte[] buffer = new byte[8192]; int count;
                    while ((count = in.read(buffer)) != -1) {
                        actual += count;
                        if (actual > LIMIT - total) { result.put("tooBig", true); break; }
                        out.write(buffer, 0, count);
                    }
                }
                if (result.optBoolean("tooBig")) break;
                total += actual;
                String mime = getContext().getContentResolver().getType(uri);
                JSObject file = new JSObject();
                file.put("path", Uri.fromFile(copy).toString());
                file.put("name", name); file.put("mime", mime == null ? intent.getType() : mime); file.put("size", actual);
                files.put(file);
            }
            if (result.optBoolean("tooBig")) { for (File f : copies) f.delete(); files = new JSArray(); }
            result.put("files", files);
            CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            CharSequence subject = intent.getCharSequenceExtra(Intent.EXTRA_SUBJECT);
            result.put("text", text != null ? text.toString() : subject != null ? subject.toString() : "");
        } catch (Exception ex) {
            for (File f : copies) f.delete();
            result = new JSObject(); result.put("files", new JSArray()); result.put("error", true);
        }
        intent.setAction(null); intent.removeExtra(Intent.EXTRA_STREAM); intent.removeExtra(Intent.EXTRA_TEXT); intent.removeExtra(Intent.EXTRA_SUBJECT);
        result.put("deliveryId", UUID.randomUUID().toString());
        pending = result;
        notifyListeners("shareReceived", result);
    }

    @PluginMethod public synchronized void getPendingShare(PluginCall call) {
        JSObject result = pending == null ? new JSObject() : pending;
        pending = null;
        call.resolve(result);
    }

    @PluginMethod public synchronized void consumeShare(PluginCall call) {
        String id = call.getString("deliveryId");
        if (pending != null && id != null && id.equals(pending.optString("deliveryId"))) pending = null;
        call.resolve();
    }
}
