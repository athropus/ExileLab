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

    // Small gold and coloured text on the dark item card benefits from contrast and scale.
    static Bitmap prepare(Bitmap src){
        int w=src.getWidth(),h=src.getHeight();
        double scale=Math.min(Math.min(2.4,1600d/w),Math.sqrt(5200000d/(w*h)));
        int width=(int)(w*scale),height=(int)(h*scale);
        Bitmap dst=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(dst);
        Paint p=new Paint(Paint.FILTER_BITMAP_FLAG);
        if(Color.red(src.getPixel(w/2,h/2))<125){
            p.setColorFilter(new ColorMatrixColorFilter(new float[]{
                -1,-1,-1,0,330, -1,-1,-1,0,330, -1,-1,-1,0,330, 0,0,0,1,0
            }));
        }
        canvas.drawBitmap(src,null,new Rect(0,0,width,height),p);
        return dst;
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
            callback.accept(card(rows));
        });
    }

    // Trim navigation and account details. No unrecognised image is relayed automatically.
    static String card(List<String> lines){
        int start=-1,end=lines.size();
        for(int i=0;i<lines.size();i++){
            String t=lines.get(i).toLowerCase(Locale.ROOT);
            if(t.matches(".*(danos? f.sicos?|physical damage|chance de acerto cr.tico|critical hit chance|item level|n.vel do item).*") && start<0)
                start=Math.max(0,i-5);
            if(start>=0&&t.matches(".*(pre.o desejado|asking price|~?\\s*b\\s*/\\s*o\\b|\\bdps\\s*:).*")){
                end=Math.min(i+2,lines.size());break;
            }
        }
        if(start<0)return "";
        return String.join("\n",lines.subList(start,end));
    }
}
