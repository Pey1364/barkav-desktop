package ir.barkav.field;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state) {
        registerPlugin(GoogleAuthPlugin.class);
        registerPlugin(SharePlugin.class);
        registerPlugin(PassphrasePlugin.class);
        super.onCreate(state);
    }
}
