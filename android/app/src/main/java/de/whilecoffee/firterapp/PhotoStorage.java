package de.whilecoffee.firterapp;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Base64InputStream;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayInputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "PhotoStorage")
public class PhotoStorage extends Plugin {
    @PluginMethod
    public void write(PluginCall call) {
        String mime = call.getString("mime");
        if (!("image/jpeg".equals(mime) || "image/png".equals(mime))) {
            call.reject("Invalid format");
            return;
        }
        if (call.getBoolean("gallery", false) && Build.VERSION.SDK_INT >= 29) {
            persist(call, null);
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType(mime)
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, intent, "destination");
    }

    @ActivityCallback
    private void destination(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.reject("cancel");
            return;
        }
        persist(call, data.getData());
    }

    private void persist(PluginCall call, Uri destination) {
        getBridge().execute(() -> {
            ContentResolver resolver = getContext().getContentResolver();
            Uri uri = destination;
            try {
                ContentValues values = new ContentValues();
                if (destination == null) {
                    values.put(MediaStore.Images.Media.DISPLAY_NAME, call.getString("name"));
                    values.put(MediaStore.Images.Media.MIME_TYPE, call.getString("mime"));
                    values.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/FiRter");
                    values.put(MediaStore.Images.Media.IS_PENDING, 1);
                    uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                }
                if (uri == null) throw new IllegalStateException();
                byte[] bytes = call.getString("data").getBytes(StandardCharsets.US_ASCII);
                try (Base64InputStream input = new Base64InputStream(new ByteArrayInputStream(bytes), Base64.DEFAULT);
                     OutputStream out = resolver.openOutputStream(uri, "wt")) {
                    byte[] buffer = new byte[65536];
                    int count;
                    while ((count = input.read(buffer)) != -1) out.write(buffer, 0, count);
                }
                if (destination == null) {
                    values.clear();
                    values.put(MediaStore.Images.Media.IS_PENDING, 0);
                    if (resolver.update(uri, values, null, null) != 1) throw new IllegalStateException();
                }
                call.resolve();
            } catch (Exception error) {
                call.reject("Unable to save photo", error);
                if (destination == null && uri != null) resolver.delete(uri, null, null);
            }
        });
    }
}
