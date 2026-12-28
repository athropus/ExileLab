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
import android.net.Uri;
import java.util.ArrayList;
import java.util.List;
import java.util.Date;
import java.text.SimpleDateFormat;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final int INK=0xff101113, PAPER=0xfff6efdf, GOLD=0xffe5c386, MUTED=0xffc3bbb0;
    private SharedPreferences prefs;
    private Search incoming;
    private final List<String> drafts=new ArrayList<>();
    private final List<Integer> failed=new ArrayList<>();
    private boolean reading;
    private String progress="",problem="";
    private void pick(){
        startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true),42);
    }
    private void read(Intent data){
        List<Uri> uris=new ArrayList<>();
        if(data.getClipData()!=null){
            for(int i=0;i<Math.min(4,data.getClipData().getItemCount());i++)
                uris.add(data.getClipData().getItemAt(i).getUri());
        }else if(Intent.ACTION_SEND_MULTIPLE.equals(data.getAction())){
            ArrayList<?> files=data.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if(files!=null)for(Object file:files){
                if(file instanceof Uri)uris.add((Uri)file);
                if(uris.size()>3)break;
            }
        }else{
            Object file=Intent.ACTION_SEND.equals(data.getAction())?data.getParcelableExtra(Intent.EXTRA_STREAM):data.getData();
            if(file instanceof Uri)uris.add((Uri)file);
        }
        failed.clear();
        problem="";
        if(uris.isEmpty() || uris.size()>3){
            problem="Escolha de 1 a 3 imagens, com uma peça por print.";
            render();return;
        }
        drafts.clear();reading=true;
        next(uris,0);
    }
    private void next(List<Uri> uris,int index){
        if(isDestroyed()||isFinishing())return;
        if(index==uris.size()){
            reading=false;
            if(drafts.isEmpty())problem="Não encontrei os dados da arma. Inclua o nome e a lista de atributos. Você pode usar a tela inteira.";
            else if(!failed.isEmpty())problem="Sem leitura no print "+failed+". Você pode comparar as outras peças.";
            render();return;
        }
        progress="Lendo print "+(index+1)+" de "+uris.size()+" no aparelho…";
        render();
        new Thread(()->{
            try{
                Capture.read(Capture.decode(getContentResolver(),uris.get(index)),value->{
                    if(value.length()>=30&&value.length()<=6000)drafts.add(value);
                    else failed.add(index+1);
                    next(uris,index+1);
                });
            }catch(Exception ex){
                runOnUiThread(()->{failed.add(index+1);next(uris,index+1);});
            }
        }).start();
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==42&&result==RESULT_OK&&data!=null)read(data);
    }

    @Override public void onCreate(Bundle restored) {
        super.onCreate(restored);
        prefs=getSharedPreferences("trade", MODE_PRIVATE);
        if (Intent.ACTION_SEND.equals(getIntent().getAction()) || Intent.ACTION_SEND_MULTIPLE.equals(getIntent().getAction())) {
            if(String.valueOf(getIntent().getType()).startsWith("image/")){
                read(getIntent());return;
            }
            String text=getIntent().getStringExtra(Intent.EXTRA_TEXT);
            incoming=Search.read(text == null ? null : text.trim());
            if(incoming==null&&text!=null&&text.length()<=6000&&text.contains("\n")){
                drafts.add(text.trim());render();return;
            }
            if (incoming==null) Toast.makeText(this,
                "Compartilhe o link de uma pesquisa oficial do Trade de PoE2.",Toast.LENGTH_LONG).show();
        }
        render();
    }

    @Override public void onRestart() {
        super.onRestart();
        if (incoming == null && drafts.isEmpty() && !reading) render();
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
        incoming=null;drafts.clear();failed.clear();problem="";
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
        if(!problem.isEmpty())label(body,problem,GOLD,16,15);
        if(reading){
            label(body,progress,GOLD,18,18);
        }else if(!drafts.isEmpty()){
            label(body,"Confira a leitura. Só o texto segue para o Lab. As imagens ficam no celular.",MUTED,15,12);
            List<android.widget.EditText> edits=new ArrayList<>();
            for(int i=0;i<drafts.size();i++){
                String text=drafts.get(i);
                label(body,(i+1)+"  ·  "+text.split("\n",2)[0],GOLD,16,14);
                android.widget.EditText edit=new android.widget.EditText(this);
                edit.setText(text);edit.setTextColor(PAPER);edit.setTextSize(14);
                edit.setMaxLines(drafts.size()>1?4:12);
                edit.setSaveEnabled(false);
                edit.setHorizontallyScrolling(false);
                edit.setOnTouchListener((v,event)->{
                    v.getParent().requestDisallowInterceptTouchEvent(v.canScrollVertically(-1)||v.canScrollVertically(1));
                    return false;
                });
                body.addView(edit);edits.add(edit);
            }
            button(body,"Comparar na minha build",true,v->{
                List<String> texts=new ArrayList<>();
                for(android.widget.EditText edit:edits){
                    String part=edit.getText().toString().trim();
                    if(!part.isEmpty())texts.add(part);
                }
                try{Tab.open(this,Capture.link(String.join(CardText.NEXT,texts)));}
                catch(IllegalArgumentException ex){Toast.makeText(this,"Confira o texto ou compare menos peças de uma vez.",Toast.LENGTH_LONG).show();}
            });
            button(body,"Escolher outros prints",false,v->pick());
            button(body,"Descartar",false,v->dismissShare());
        }else if (incoming!=null) {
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
            label(body,"Escolha até 3 prints do Trade para comparar com o equipamento da sua build. Use uma peça por imagem, com o nome e os atributos visíveis.",PAPER,16,12);
            button(body,"Escolher prints",true,v->pick());
            button(body,"Abrir ExileLab",false,v->Tab.open(this,Search.LAB));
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
        if(!reading&&drafts.isEmpty()){
            if(incoming!=null)button(body,"Escolher prints",false,v->pick());
            label(body,"Compartilhe uma imagem para comparar a peça ou o link para guardar a busca.",MUTED,15,14);
        }
        label(body,"PRÉVIA   ·   0.3",0xffb09976,12,28).setGravity(Gravity.CENTER);
        setContentView(scroll);
    }
}
