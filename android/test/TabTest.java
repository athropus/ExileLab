package app.exilelab.market;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/** Uses an emulator with no player account. All browser intents are blocked in process. */
public final class TabTest extends Instrumentation {
    private final LinkedBlockingQueue<Intent> pending = new LinkedBlockingQueue<>();
    @Override public void onCreate(Bundle args) { super.onCreate(args); start(); }

    private static Button find(View v, String title) {
        if (v instanceof Button && title.equals(((Button)v).getText().toString())) return (Button)v;
        if (v instanceof ViewGroup) {
            ViewGroup group=(ViewGroup)v;
            for(int i=0;i<group.getChildCount();i++) {
                Button result=find(group.getChildAt(i),title);
                if(result!=null) return result;
            }
        }
        return null;
    }

    private void tap(Activity a, String title) {
        boolean[] hit={false};
        runOnMainSync(()->{
            Button v=find(a.getWindow().getDecorView(),title);
            if (v!=null && v.isEnabled()) hit[0]=v.performClick();
        });
        if (!hit[0]) throw new AssertionError("Missing button "+title);
        waitForIdleSync();
    }

    private void checkTab(String expected) throws Exception {
        Intent tab=pending.poll(5,TimeUnit.SECONDS);
        if (tab==null || !expected.equals(tab.getDataString()) ||
                !tab.hasExtra("android.support.customtabs.extra.SESSION") ||
                !tab.hasCategory(Intent.CATEGORY_BROWSABLE) ||
                tab.getIntExtra("androidx.browser.customtabs.extra.SHARE_STATE",0)!=1)
            throw new AssertionError("Unexpected browser request");
    }

    @Override public void onStart() {
        Bundle result=new Bundle();
        try {
            addMonitor(new ActivityMonitor() {
                @Override public ActivityResult onStartActivity(Intent intent) {
                    if(Intent.ACTION_VIEW.equals(intent.getAction()) && !"exilelab".equals(intent.getScheme())) {
                        pending.add(new Intent(intent));
                        return new ActivityResult(Activity.RESULT_CANCELED,null);
                    }
                    return null;
                }
            });
            Intent home=new Intent(getTargetContext(),MainActivity.class).setAction(Intent.ACTION_MAIN)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            Activity main=startActivitySync(home);
            tap(main,"Abrir ExileLab");
            checkTab(Search.LAB);
            String url="https://www.pathofexile.com/trade2/search/poe2/Test%20League/fixture";
            Search query=Search.read(url);
            Intent open=new Intent(Intent.ACTION_VIEW,Uri.parse(Search.PREFIX+query.token()))
                .setPackage("app.exilelab.market").addCategory(Intent.CATEGORY_BROWSABLE);
            runOnMainSync(()->main.startActivity(open));
            checkTab(url);
            waitForIdleSync();
            Intent share=new Intent(Intent.ACTION_SEND).setType("text/plain")
                .setPackage("app.exilelab.market").putExtra(Intent.EXTRA_TEXT,url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            Activity save=startActivitySync(share);
            tap(save,"Guardar pesquisa");
            tap(save,"Abrir no Trade");
            checkTab(url);
            tap(save,"Levar a busca ao Lab");
            checkTab(query.labUrl());
            tap(save,"Remover pesquisa");
            LinkedBlockingQueue<String> resultText=new LinkedBlockingQueue<>();
            android.graphics.Bitmap image=android.graphics.Bitmap.createBitmap(1000,700,android.graphics.Bitmap.Config.ARGB_8888);
            android.graphics.Canvas canvas=new android.graphics.Canvas(image);
            canvas.drawColor(0xff101010);
            android.graphics.Paint pen=new android.graphics.Paint(1);
            pen.setColor(0xffffffff);pen.setTextSize(42);
            int y=80;
            for(String line:new String[]{"Test Staff","Dreaming Quarterstaff","Physical Damage: 97-131","Item Level: 80","Requires Level 78","21% increased Attack Speed"}){
                canvas.drawText(line,100,y,pen);y+=80;
            }
            runOnMainSync(()->Capture.recognize(Capture.prepare(image),resultText::offer));
            String raw=resultText.poll(45,TimeUnit.SECONDS);
            if(raw==null||!raw.contains("97")||!raw.contains("80"))throw new AssertionError("OCR failed: "+raw);
            Activity item=startActivitySync(share.putExtra(Intent.EXTRA_TEXT,raw));
            tap(item,"Comparar na minha build");
            checkTab(Capture.link(raw));
            android.graphics.Bitmap screen=android.graphics.Bitmap.createBitmap(720,1420,android.graphics.Bitmap.Config.ARGB_8888);
            canvas=new android.graphics.Canvas(screen);
            canvas.drawColor(0xff101010);
            pen.setColor(0xffdfba69);
            canvas.drawRect(0,400,720,404,pen);
            canvas.drawRect(0,470,720,474,pen);
            pen.setTextAlign(android.graphics.Paint.Align.CENTER);pen.setTextSize(26);
            canvas.drawText("Teste Solar",360,431,pen);
            canvas.drawText("Bastão Aegis",360,461,pen);
            pen.setColor(0xffbbbbff);pen.setTextSize(22);
            y=516;
            for(String line:new String[]{"Danos físicos : 110-181","Dano de relâmpago : 1-268",
                "Chance de Acerto Crítico : 10,00%","Ataques por segundo : 1,60","Nível do item : 81",
                "Solicitar: Nível 79, 127 Dex, 50 Int","+13% de chance de bloqueio","~b/o 1 Divino",
                "DPS : 494.4","Taxa: 20","Private#0000"}){
                canvas.drawText(line,360,y,pen);y+=38;
            }
            if(!java.util.Arrays.equals(Capture.heading(screen),new int[]{403,470}))throw new AssertionError("Missed header");
            Capture.read(screen,resultText::offer);
            String pt=resultText.poll(45,TimeUnit.SECONDS);
            if(pt==null||!pt.contains("110")||!pt.contains("268")||pt.contains("Private"))throw new AssertionError("PT card: "+pt);
            System.out.println("Portuguese test card: "+pt);
            String batch=String.join(CardText.NEXT,raw,pt,raw);
            Activity multi=startActivitySync(share.putExtra(Intent.EXTRA_TEXT,batch));
            tap(multi,"Comparar na minha build");
            checkTab(Capture.link(batch));
            if (!pending.isEmpty()) throw new AssertionError("Unrequested tab");
            result.putString("stream","EXILELAB_ANDROID_OK: launch, deep link, share, save, reopen, return, clear, OCR, item, PT card, batch");
            finish(Activity.RESULT_OK,result);
        } catch(Throwable e) {
            result.putString("stream","FAILED: "+android.util.Log.getStackTraceString(e));
            finish(Activity.RESULT_CANCELED,result);
        }
    }
}
