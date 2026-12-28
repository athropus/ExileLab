package app.exilelab.market;

import android.content.ContentResolver;
import android.graphics.*;
import android.net.Uri;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.*;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.Consumer;

final class Capture {
    static String link(String text) {
        byte[] raw=text.trim().getBytes(StandardCharsets.UTF_8);
        if(raw.length<30 || raw.length>6000) throw new IllegalArgumentException();
        return Search.LAB+"#el-item="+Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }

    // Limit decompression and memory before attempting OCR. Only explicit local grants.
    static Bitmap decode(ContentResolver resolver, Uri uri) throws IOException {
        if (uri==null || !"content".equals(uri.getScheme())) throw new IOException();
        byte[] bytes;
        try(InputStream in=resolver.openInputStream(uri); ByteArrayOutputStream out=new ByteArrayOutputStream()){
            if(in==null) throw new IOException();
            byte[] buf=new byte[32768];
            for(int n;(n=in.read(buf))!=-1;){
                if(out.size()+n>16*1024*1024) throw new IOException();
                out.write(buf,0,n);
            }
            bytes=out.toByteArray();
        }
        BitmapFactory.Options opt=new BitmapFactory.Options();
        opt.inJustDecodeBounds=true;
        BitmapFactory.decodeByteArray(bytes,0,bytes.length,opt);
        if(opt.outWidth<160 || opt.outHeight<120 || opt.outWidth>14000 || opt.outHeight>14000)
            throw new IOException();
        opt.inJustDecodeBounds=false;
        opt.inSampleSize=1;
        while((long)opt.outWidth*opt.outHeight/opt.inSampleSize/opt.inSampleSize>4500000)opt.inSampleSize*=2;
        Bitmap b=BitmapFactory.decodeByteArray(bytes,0,bytes.length,opt);
        if(b==null)throw new IOException();
        return b;
    }

    // The rare Trade card has two thin gold rules around its name. Ignore the
    // browser toolbar and the picture above it, even when the page is scrolled.
    static int[] heading(Bitmap src){
        int w=src.getWidth(),h=src.getHeight(),last=-1;
        int[] row=new int[w];
        for(int y=0;y<h;y++){
            src.getPixels(row,0,w,0,y,w,1);
            int gold=0;
            for(int i=0;i<48;i++){
                int px=row[w*(6+i)/60];
                int r=Color.red(px),g=Color.green(px),b=Color.blue(px);
                if(r>95 && g>74 && r>=g && g*100>b*116 && r-b>35)gold++;
            }
            if(gold<33)continue;
            if(last>=0 && y-last>=w*.072 && y-last<=w*.135 && h-y>w*.24)
                return new int[]{last,y};
            last=y;
        }
        return null;
    }
    static Bitmap prepare(Bitmap src){return prepare(src,true);}
    static Bitmap prepare(Bitmap src,boolean focus){
        int[] band=focus?heading(src):null;
        int w=src.getWidth(),top=band==null?0:band[0]+1,h=src.getHeight()-top;
        double scale=Math.min(Math.min(2.6,1720d/w),Math.sqrt(5000000d/(w*h)));
        int width=(int)(w*scale),height=(int)(h*scale);
        Bitmap dst=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(dst);
        Paint p=new Paint(Paint.FILTER_BITMAP_FLAG);
        int dark=0;
        for(int y=1;y<=5;y++)for(int x=1;x<=5;x++)
            if(Color.green(src.getPixel(w*x/6,top+h*y/6))<125)dark++;
        if(dark>=13 || band!=null){
            float a=focus?-.72f:-1f, b=focus?313:330;
            p.setColorFilter(new ColorMatrixColorFilter(new float[]{
                a,a,a,0,b, a,a,a,0,b, a,a,a,0,b, 0,0,0,1,0
            }));
        }
        canvas.drawBitmap(src,new Rect(0,top,w,top+h),new Rect(0,0,width,height),p);
        if(band!=null){
            // Hide the jewels either side of the title only. Keep every affix and tier.
            Paint white=new Paint(); white.setColor(Color.WHITE);
            int bottom=(int)((band[1]-top)*scale);
            canvas.drawRect(0,0,width*.11f,bottom,white);
            canvas.drawRect(width*.89f,0,width,bottom,white);
        }
        return dst;
    }

    static void read(Bitmap original, Consumer<String> callback){
        attempt(original,true,"",callback);
    }
    // Process one bitmap at a time. A second, full-page pass rescues a missed
    // heading or small print without merging lines from two different cards.
    private static void attempt(Bitmap original, boolean focus, String previous, Consumer<String> callback){
        new Thread(()->{
            try{
                Bitmap prepared=prepare(original,focus);
                recognize(prepared,text->{
                    prepared.recycle();
                    int score=CardText.score(text);
                    if(focus && score<34){attempt(original,false,text,callback);return;}
                    original.recycle();
                    callback.accept(score>=CardText.score(previous)?text:previous);
                });
            }catch(RuntimeException ex){
                original.recycle();
                new android.os.Handler(android.os.Looper.getMainLooper()).post(()->callback.accept(previous));
            }
        }).start();
    }

    static void recognize(Bitmap b,Consumer<String> callback){
        TextRecognizer recognizer=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        recognizer.process(InputImage.fromBitmap(b,0)).addOnCompleteListener(task->{
            recognizer.close();
            if(!task.isSuccessful()){callback.accept("");return;}
            List<Text.Line> lines=new ArrayList<>();
            for(Text.TextBlock block:task.getResult().getTextBlocks())
                for(Text.Line line:block.getLines()) if(line.getBoundingBox()!=null)lines.add(line);
            lines.sort(Comparator.comparingInt(a->a.getBoundingBox().centerY()));
            List<String> rows=new ArrayList<>();
            for(int i=0;i<lines.size();){
                Rect r=lines.get(i).getBoundingBox();
                List<Text.Line> row=new ArrayList<>();
                row.add(lines.get(i++));
                while(i<lines.size()&&Math.abs(lines.get(i).getBoundingBox().centerY()-r.centerY())<r.height()*.48)
                    row.add(lines.get(i++));
                row.sort(Comparator.comparingInt(a->a.getBoundingBox().left));
                StringBuilder s=new StringBuilder();
                for(Text.Line l:row)s.append(l.getText()).append(" ");
                rows.add(s.toString().trim());
            }
            callback.accept(CardText.select(rows));
        });
    }

}
