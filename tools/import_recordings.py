from pathlib import Path
import json, sys, zipfile, subprocess as sp, shutil, os

# Source times (ms) chosen near phrase breaks in the supplied recordings.
TRACKS = [
 ('baigujing', '三打白骨精', False, '唐僧一行赶路，少了齐天大圣。听听说到孙悟空时，板声怎样停下来。', [22460,45170,69540], ['师徒赶路','说到悟空','闻钟寻寺','进殿祈愿']),
 ('kanshengqi', '看升旗', True, '从广场上的人声到护旗队的脚步，留意排比句里一声紧接一声的板响。', [23640,43400,63670,84060], ['清晨的广场','等候升旗','护旗队列','走过金水桥','一声口令']),
 ('nezha', '哪吒闹海', False, '从海鸟的鸣叫听到哪吒跃入海中，试着分辨叙述和动作描写的快慢。', [23410,45390,67700], ['海上风光','小孩出场','金圈红肚兜','跃入水中']),
 ('raokouling', '绕口令', False, '一连串的“六”字越说越密，跟着竹板找每一句的起头。', [19450,44260], ['说到通州','六十六','连环绕口']),
 ('shibachou', '十八愁', False, '从正月一路数到中秋，听“愁”字怎样把一串动物名连起来。', [20620,42010,61270], ['数节令','引出十八愁','挨个说愁','各有各的愁']),
 ('wusongdadian', '武松打店', False, '武松被押解上路。听讲述转进人物对话时，声音和节拍怎样变化。', [19700,43350,64710], ['武松发配','三人上路','三伏天赶路','路上对话']),
 ('changzheng', '长征', True, '从革命往事讲到红军长征，听重音怎样落在一连串短句上。', [27080,54130], ['开篇叙事','说到长征','回望来路']),
]


def convert(ff, path, *args, data=None):
    return sp.run([ff,'-nostdin','-hide_banner','-v','error','-y',*path,*args],input=data,stdout=sp.PIPE,check=True).stdout


def generate(archive, ff):
    out = Path('data/audio')
    (out/'clips').mkdir(parents=True,exist_ok=True)
    folder = Path('data/templates')
    index = folder/'index.json'
    examples = [t for t in json.loads(index.read_text(encoding='utf8'))['templates'] if not t.get('recording')]
    recordings,templates = [],[]
    def decode(src):
        return convert(ff, ['-i',str(src)],'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','pipe:1')
    def encode(path,pcm):
        convert(ff,['-f','f32le','-ac','1','-ar','48000','-i','pipe:0'],'-map_metadata','-1','-af','volume=0.68','-c:a','libmp3lame','-b:a','128k',str(path),data=pcm)
    with zipfile.ZipFile(archive) as z:
        entries={}
        for f in z.infolist():
            if f.is_dir() or not f.filename.lower().endswith('.mp3'):continue
            name=f.filename
            if not f.flag_bits&0x800:
                try:name=name.encode('cp437').decode('gb18030')
                except UnicodeError:pass
            if Path(name).stem in entries:raise ValueError('Duplicate recording')
            entries[Path(name).stem]=f
        if set(entries)!={row[1] for row in TRACKS}:raise ValueError('Unexpected track list')
        for n,(slug,title,red,summary,cuts,labels) in enumerate(TRACKS):
            if entries[title].file_size>12_000_000:raise ValueError('Unexpected track size')
            pcm=decode_bytes(ff,z.read(entries[title]))
            duration=round(len(pcm)/192)
            edges=[0,*cuts,duration]
            if any(not 15000<=b-a<=30000 for a,b in zip(edges,edges[1:])) or len(labels)!=len(edges)-1:raise ValueError(title)
            full=out/f'{slug}.mp3'
            encode(full,pcm)
            recordings.append(dict(id=slug,title=title,audio=full.as_posix(),duration_ms=duration,red=red,summary=summary))
            print(title,duration,'ms',end=': ')
            for part,(a,b,label) in enumerate(zip(edges,edges[1:],labels),1):
                key=f'KB-{101+n*10+part-1}'
                clip=out/'clips'/f'{key}.mp3'
                encode(clip,pcm[192*a:192*b]); decoded=decode(clip)
                if abs(len(decoded)/192-(b-a))>1:raise ValueError('Wrong audio length: '+key)
                # Run the same detector on the same decoded clip that students hear.
                js="""import {readFileSync} from 'node:fs';import {detectOnsetsFromSignal} from './studio-core.js';
const b=readFileSync(0);console.log(JSON.stringify(detectOnsetsFromSignal(new Float32Array(b.buffer,b.byteOffset,b.length/4),48000)));"""
                beats=json.loads(sp.run(['node','--input-type=module','-e',js],input=decoded,stdout=sp.PIPE,check=True).stdout)
                if not beats or min(beats)<0 or max(beats)>=b-a or any(y-x<120 for x,y in zip(beats,beats[1:])):raise ValueError(key)
                template=dict(id=key,title=f'{title} · 第 {part} 段',beats_ms=beats)
                (folder/f'{key}.json').write_text(json.dumps(template,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
                templates.append(dict(id=key,file=f'{key}.json',title=template['title'],recording=slug,number=part,label=label,start_ms=a,duration_ms=b-a,audio=clip.as_posix(),bansi=[],zhe='',verified=False,beat_count=len(beats)))
                print(key,len(beats),end='  ')
            print(flush=True)
    index.write_text(json.dumps(dict(recordings=recordings,templates=templates+examples),ensure_ascii=False,indent=2)+'\n',encoding='utf8')


def decode_bytes(ff,mp3):
    return convert(ff,['-f','mp3','-i','pipe:0'],'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','pipe:1',data=mp3)


if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf8')
    ff=os.getenv('FFMPEG') or shutil.which('ffmpeg') or 'ffmpeg'
    generate(sys.argv[1],ff)
