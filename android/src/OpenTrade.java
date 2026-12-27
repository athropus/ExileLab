package app.exilelab.market;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;

/** No WebView. Validated links go to a browser in a separate top-level context. */
public final class OpenTrade extends Activity {
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        Intent incoming = getIntent();
        Search search = Intent.ACTION_VIEW.equals(incoming.getAction())
                ? Search.fromAppLink(incoming.getDataString()) : null;
        if (search == null) {
            Toast.makeText(this, "Endereço de pesquisa inválido.", Toast.LENGTH_SHORT).show();
        } else if (saved == null) {
            Tab.open(this, search.url);
        }
        finish();
    }
}
