package app.exilelab.market;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

final class Tab {
    static void open(Activity activity, String url) {
        // The public Custom Tabs intent contract accepts a null binder for a
        // session without callbacks. Browsers without support use ACTION_VIEW.
        Intent tab = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        tab.addCategory(Intent.CATEGORY_BROWSABLE);
        Bundle options = new Bundle();
        options.putBinder("android.support.customtabs.extra.SESSION", null);
        options.putInt("android.support.customtabs.extra.TOOLBAR_COLOR", 0xff151619);
        options.putInt("android.support.customtabs.extra.TITLE_VISIBILITY", 1);
        options.putInt("androidx.browser.customtabs.extra.SHARE_STATE", 1);
        tab.putExtras(options);
        try {
            activity.startActivity(tab);
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(activity, "Nenhum navegador disponível para abrir o link.", Toast.LENGTH_LONG).show();
        }
    }
}
