# Makes public/drone-sim-media/redwood/ from Poly Haven scans (CC0). Needs bpy and pillow. Run where as/<asset>/ holds the downloads
# (fir_sapling_medium glTF at 1k; metasequoia_bark, forest_leaves_03, weathered_planks as Diffuse.jpg and nor_gl.jpg at 2k); writes to rw/.
import bpy,math,os,subprocess,numpy as np
from mathutils import Vector,Matrix
from PIL import Image,ImageFilter
A=os.path.abspath('as');O=os.path.abspath('rw');os.makedirs(O,exist_ok=True);bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=A+'/fir_sapling_medium/fir_sapling_medium.gltf');M=sorted([o for o in bpy.data.objects if o.type=='MESH'],key=lambda o:o.name)
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=1.3
r=S.render;r.engine='CYCLES';S.cycles.samples=16;S.cycles.use_denoising=False;S.cycles.transparent_max_bounces=24;r.film_transparent=True;r.resolution_x=r.resolution_y=1024;S.view_settings.view_transform='Standard';r.image_settings.color_mode='RGBA'
c=bpy.data.cameras.new('c');c.type='ORTHO';co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;at=Image.new('RGBA',(2048,2048))
for k,(i,a) in enumerate(((0,0),(1,1.2),(2,.4),(0,2.1))):
    for j,o in enumerate(M):o.hide_render=j!=i
    o=M[i];P=[o.matrix_world@Vector(q) for q in o.bound_box];lo=[min(p[t] for p in P) for t in range(3)];hi=[max(p[t] for p in P) for t in range(3)];h=hi[2]-lo[2];c.ortho_scale=h*1.0;cx,cy=(lo[0]+hi[0])/2,(lo[1]+hi[1])/2
    # squeeze: the sapling is about twice as tall as wide, so the picture is stretched to fill the square and unstretched on the model
    r.pixel_aspect_x=1;co.location=(cx+30*math.sin(a),cy-30*math.cos(a),lo[2]+h/2);co.rotation_euler=(math.pi/2,0,a);r.filepath=O+f'/c{k}.png';bpy.ops.render.render(write_still=True)
    im=Image.open(r.filepath).convert('RGBA').crop((192,0,832,1024)).resize((1024,1024),Image.LANCZOS);at.paste(im,((k%2)*1024,(k//2)*1024))
# bleed colour into the clear parts so edges do not go dark
rgb=at.convert('RGB');al=at.split()[3];n=np.asarray(rgb).astype(float);m=(np.asarray(al)>100)[...,None];mean=(n*m).sum((0,1))/m.sum();acc=np.where(m,n,0);wt=m.astype(float)
for s in(2,4,8,16):
    pm=Image.fromarray(np.uint8(np.clip(acc,0,255))).filter(ImageFilter.BoxBlur(s));pw=Image.fromarray(np.uint8(wt[...,0]*255)).filter(ImageFilter.BoxBlur(s));q=np.asarray(pw).astype(float)[...,None]/255;fill=np.where(q>.02,np.asarray(pm)/np.maximum(q,.02),0);new=(wt<.5)&(q>.02);acc=np.where(new,np.clip(fill,0,255),acc);wt=np.where(new,1,wt)
acc=np.where(wt<.5,mean,acc);out=Image.fromarray(np.uint8(acc)).convert('RGB');out.putalpha(al);print('mean',mean,'cover',m.mean());out.save(O+'/fir.webp',quality=82,method=4,exact=True)
for n,a in(('rbark','metasequoia_bark'),('duff','forest_leaves_03'),('plank','weathered_planks')):
    for suf,k in(('','Diffuse'),('_n','nor_gl')):
        im=Image.open(f'{A}/{a}/{k}.jpg').convert('RGB');im.resize((1024,1024),Image.LANCZOS).save(f'{O}/{n}{suf}.jpg',quality=84);
        if n=='rbark':im.save(f'{O}/{n}2{suf}.jpg',quality=82)
