package app.exilelab.market;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.Date;
import java.text.SimpleDateFormat;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final int INK=0xff101113, PAPER=0xfff6efdf, GOLD=0xffe5c386, MUTED=0xffc3bbb0;
    private SharedPreferences prefs;
    private Search incoming;

    @Override public void onCreate(Bundle restored) {
        super.onCreate(restored);
        prefs=getSharedPreferences("trade", MODE_PRIVATE);
        if (Intent.ACTION_SEND.equals(getIntent().getAction())) {
            String text=getIntent().getStringExtra(Intent.EXTRA_TEXT);
            incoming=Search.read(text == null ? null : text.trim());
            if (incoming==null) Toast.makeText(this,
                "Compartilhe o link de uma pesquisa oficial do Trade de PoE2.",Toast.LENGTH_LONG).show();
        }
        render();
    }

    @Override public void onRestart() {
        super.onRestart();
        if (incoming == null) render();
    }

    private int dp(int n) { return Math.round(n*getResources().getDisplayMetrics().density); }

    private GradientDrawable surface(int bg,int line) {
        GradientDrawable g=new GradientDrawable();
        g.setColor(bg);g.setStroke(dp(1),line);g.setCornerRadius(dp(12));
        return g;
    }

    private TextView label(LinearLayout parent,String s,int color,int size,int gap) {
        TextView v=new TextView(this);
        v.setText(s);v.setTextColor(color);v.setTextSize(size);v.setLineSpacing(dp(3),1);
        v.setPadding(0,dp(gap),0,0);parent.addView(v);
        return v;
    }

    private Button button(LinearLayout parent,String text,boolean primary,View.OnClickListener run) {
        Button b=new Button(this);
        b.setAllCaps(false);b.setText(text);b.setTextSize(16);b.setMinHeight(dp(52));
        b.setTextColor(primary?INK:GOLD);b.setBackground(surface(primary?GOLD:0xff18191c,primary?GOLD:0xff6e5a3c));
        b.setPadding(dp(10),dp(10),dp(10),dp(10));b.setOnClickListener(run);
        LinearLayout.LayoutParams place=new LinearLayout.LayoutParams(-1,-2);
        place.topMargin=dp(13);parent.addView(b,place);
        return b;
    }

    private void dismissShare() {
        setIntent(new Intent(Intent.ACTION_MAIN));
        incoming=null;
        render();
    }

    private void render() {
        ScrollView scroll=new ScrollView(this);
        scroll.setBackgroundColor(INK);scroll.setFillViewport(true);
        scroll.setOnApplyWindowInsetsListener((view,w)->{
            view.setPadding(w.getSystemWindowInsetLeft(),w.getSystemWindowInsetTop(),
                    w.getSystemWindowInsetRight(),w.getSystemWindowInsetBottom());
            return w;
        });
        LinearLayout body=new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);body.setPadding(dp(22),dp(24),dp(22),dp(26));
        scroll.addView(body,new ScrollView.LayoutParams(-1,-2));
        TextView brand=label(body,"◆   E X I L E L A B     /     P O E  2",GOLD,13,4);
        brand.setTypeface(Typeface.DEFAULT_BOLD);
        label(body,"Mercado",PAPER,36,15).setTypeface(Typeface.SERIF);
        label(body,"Escolha o equipamento e o orçamento no Lab. Abra o Trade com os filtros da sua build.",MUTED,16,8);
        if (incoming!=null) {
            Search candidate=incoming;
            label(body,"Pesquisa recebida",GOLD,15,24);
            label(body,candidate.league,PAPER,22,3).setTypeface(Typeface.SERIF);
            label(body,"Substituir a pesquisa guardada neste aparelho? Só o endereço da busca será salvo.",MUTED,14,6);
            button(body,"Guardar pesquisa",true,v->{
                prefs.edit().putString("search",candidate.url).putLong("saved",System.currentTimeMillis()).apply();
                dismissShare();
            });
            button(body,"Descartar",false,v->dismissShare());
        } else {
            button(body,"Abrir ExileLab",true,v->Tab.open(this,Search.LAB));
            label(body,"A prévia pode pedir login da Vercel. Use o mesmo navegador para manter suas builds.",MUTED,13,8);
            Search saved=Search.read(prefs.getString("search",null));
            LinearLayout box=new LinearLayout(this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setBackground(surface(0xff1c1d20,0xff494032));box.setPadding(dp(16),dp(16),dp(16),dp(16));
            LinearLayout.LayoutParams placement=new LinearLayout.LayoutParams(-1,-2);
            placement.topMargin=dp(28);body.addView(box,placement);
            label(box,"Pesquisa guardada",GOLD,15,0).setTypeface(Typeface.DEFAULT_BOLD);
            if (saved==null) {
                label(box,"No Trade, use Compartilhar e escolha ExileLab. Você poderá retomar a pesquisa aqui.",PAPER,16,10);
            } else {
                label(box,saved.league,PAPER,22,7).setTypeface(Typeface.SERIF);
                String at=new SimpleDateFormat("dd/MM/yyyy · HH:mm",new Locale("pt","BR")).format(new Date(prefs.getLong("saved",0)));
                label(box,at,MUTED,13,3);
                button(box,"Abrir no Trade",false,v->Tab.open(this,saved.url));
                button(box,"Levar a busca ao Lab",false,v->Tab.open(this,saved.labUrl()));
                button(box,"Remover pesquisa",false,v->{prefs.edit().clear().apply();render();});
            }
        }
        label(body,"Como voltar",GOLD,15,28);
        label(body,"Feche a aba do Trade para voltar ao Lab. O navegador controla o login. A pesquisa não transfere os anúncios para o simulador.",MUTED,15,7);
        label(body,"PRÉVIA   ·   0.1",0xffb09976,12,28).setGravity(Gravity.CENTER);
        setContentView(scroll);
    }
}
