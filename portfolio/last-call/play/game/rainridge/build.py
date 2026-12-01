"""Bundle the source of the endless course for both offline game entry points."""
import json
from pathlib import Path

def build():
    here=Path(__file__).resolve().parent
    src=here/"src"
    def read(name):return (src/name).read_text(encoding="utf-8")
    modules=("glsl_common","textures","frame_post","sky_backdrop","track_ground","trees_foliage",
             "blades_flowers","cockpit_v4","driving","rallycar","luggage","fx_rain","gameplay_mobile","hud_audio")
    head=read("shell_head.html").replace("__LAUNCH_WEBP__","")
    body="\n".join(read(name+".js") for name in modules).replace("'hpt_","'last-call.ridge.")
    page=head+"\n"+body+"\n"+read("shell_tail.html")
    payload="/* Generated from rainridge/src by rainridge/build.py. License in rainridge/LICENSE. */\nwindow.rainridgePage="+json.dumps(page,ensure_ascii=False)+";\n"
    (here.parent/"ridge-world.js").write_text(payload,encoding="utf-8")

if __name__=="__main__":build()
