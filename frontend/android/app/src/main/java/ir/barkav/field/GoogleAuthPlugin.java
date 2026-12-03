// FD-21: Native Google account selection and Drive authorization.
package ir.barkav.field;
import android.accounts.Account;
import android.app.Activity;
import android.os.CancellationSignal;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.credentials.*;
import androidx.credentials.exceptions.*;
import com.google.android.libraries.identity.googleid.*;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.Scope;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Collections;

@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {
    private ActivityResultLauncher<IntentSenderRequest> launcher;
    private PluginCall pending;
    @Override public void load() {
        launcher = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result -> {
            PluginCall call = pending; pending = null;
            if (call == null) return;
            if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) { call.reject("CANCELLED", "CANCELLED"); return; }
            try { finish(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(result.getData())); }
            catch (Exception e) { call.reject("CONSENT", "CONSENT"); }
        });
    }
    @PluginMethod public void accessToken(PluginCall call) {
        if (pending != null) { call.reject("CANCELLED", "CANCELLED"); return; }
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        if (!interactive) {
            String selected = getActivity().getPreferences(Activity.MODE_PRIVATE).getString("google_account", null);
            if (selected == null) { call.reject("CONSENT", "CONSENT"); return; }
            authorize(call, new Account(selected, "com.google"), false); return;
        }
        String id = call.getString("serverClientId");
        if (id == null || id.isEmpty()) { call.reject("NO_ACCOUNT", "NO_ACCOUNT"); return; }
        GetGoogleIdOption option = new GetGoogleIdOption.Builder().setServerClientId(id).setFilterByAuthorizedAccounts(false).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager.create(getActivity()).getCredentialAsync(getActivity(), request, new CancellationSignal(), getActivity().getMainExecutor(), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
            @Override public void onResult(GetCredentialResponse response) {
                try {
                    CustomCredential credential = (CustomCredential) response.getCredential();
                    String account = GoogleIdTokenCredential.createFrom(credential.getData()).getId();
                    getActivity().getPreferences(Activity.MODE_PRIVATE).edit().putString("google_account", account).apply();
                    authorize(call, new Account(account, "com.google"), true);
                } catch (Exception e) { call.reject("NO_ACCOUNT", "NO_ACCOUNT"); }
            }
            @Override public void onError(GetCredentialException e) {
                String code = e instanceof GetCredentialCancellationException ? "CANCELLED" : e instanceof NoCredentialException ? "NO_ACCOUNT" : "NETWORK";
                call.reject(code, code);
            }
        });
    }
    private void authorize(PluginCall call, Account account, boolean interactive) {
        AuthorizationRequest.Builder builder = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope("https://www.googleapis.com/auth/drive.file")));
        if (account != null) builder.setAccount(account);
        Identity.getAuthorizationClient(getActivity()).authorize(builder.build()).addOnSuccessListener(result -> {
            if (!result.hasResolution()) { finish(call, result); return; }
            if (!interactive) { call.reject("CONSENT", "CONSENT"); return; }
            if (pending != null) { call.reject("CANCELLED", "CANCELLED"); return; }
            pending = call;
            try { launcher.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build()); }
            catch (Exception e) { pending = null; call.reject("NETWORK", "NETWORK"); }
        }).addOnFailureListener(e -> call.reject("NETWORK", "NETWORK"));
    }
    private void finish(PluginCall call, AuthorizationResult result) {
        String token = result.getAccessToken();
        if (token == null || token.isEmpty()) { call.reject("CONSENT", "CONSENT"); return; }
        JSObject value = new JSObject(); value.put("token", token); call.resolve(value);
    }
}
