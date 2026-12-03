// FD-14a: encrypt the phone passphrase with a non-exportable Android Keystore key.
package ir.barkav.field;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "Passphrase")
public class PassphrasePlugin extends Plugin {
    private static final String ALIAS = "barkav.field.passphrase";
    private SharedPreferences prefs() { return getContext().getSharedPreferences("barkav_secure", Context.MODE_PRIVATE); }
    private SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore"); store.load(null);
        if (!store.containsAlias(ALIAS)) {
            KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            gen.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            gen.generateKey();
        }
        return (SecretKey) store.getKey(ALIAS, null);
    }
    @PluginMethod public void set(PluginCall call) {
        try {
            String value = call.getString("value"); if (value == null) { call.reject("عبارت عبور وارد نشده است."); return; }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key());
            String iv = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP);
            String ct = Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
            if (!prefs().edit().putString("iv", iv).putString("ciphertext", ct).commit()) throw new Exception();
            call.resolve();
        } catch (Exception e) { call.reject("ذخیرهٔ امن عبارت عبور انجام نشد."); }
    }
    @PluginMethod public void get(PluginCall call) {
        try {
            String iv = prefs().getString("iv", null), ct = prefs().getString("ciphertext", null);
            JSObject result = new JSObject();
            if (iv != null && ct != null) {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP)));
                result.put("value", new String(cipher.doFinal(Base64.decode(ct, Base64.NO_WRAP)), StandardCharsets.UTF_8));
            }
            call.resolve(result);
        } catch (Exception e) { call.reject("خواندن امن عبارت عبور انجام نشد."); }
    }
    @PluginMethod public void clear(PluginCall call) {
        if (prefs().edit().clear().commit()) call.resolve(); else call.reject("حذف عبارت عبور انجام نشد.");
    }
    @Override protected void handleOnResume() { notifyListeners("resume", new JSObject()); }
}
