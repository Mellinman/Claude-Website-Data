# Second set for the jungle map: ground-cover cards (grass, shrubs, nettles, ferns) and 2048 px surfaces for desktops.
import bpy,sys,os,random,numpy as np
from mathutils import Vector
from PIL import Image
from scipy.ndimage import distance_transform_edt as EDT
B,OUT=sys.argv[1:3];random.seed(4);rr=random.uniform
def T(n,k):return np.asarray(Image.open(f'{B}/t/{n}_{k}.jpg').convert('RGB')).astype(float)
def sv(n,a,q=80):Image.fromarray(np.clip(a,0,255).astype('uint8')).save(f'{OUT}/{n}.jpg',quality=q);print(n,os.path.getsize(f'{OUT}/{n}.jpg')//1024,'KB')
def des(a,s):g=a.mean(2,keepdims=True);return g+(a-g)*s
s=des(.55*T('rock_face_03','Diffuse')+.45*T('mossy_rock','Diffuse'),.4);sv('stone2',s/s.mean()*150*np.array([1.04,1,.92]));sv('stone2_n',T('rock_face_03','nor_gl'),82);sv('bark2',des(T('bark_willow_02','Diffuse'),.8)*np.array([.86,.78,.68]));sv('bark2_n',T('bark_willow_02','nor_gl'),82)
sv('ground2',T('brown_mud_leaves_01','Diffuse')*.5+T('forest_leaves_02','Diffuse')*.4,78);sv('ground2_n',T('forest_leaves_02','nor_gl'),80)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=1.4
r=S.render;r.engine='CYCLES';S.cycles.samples=20;S.cycles.use_denoising=False;S.cycles.transparent_max_bounces=32;r.film_transparent=True;r.resolution_x=r.resolution_y=1024;S.view_settings.view_transform='Standard';r.image_settings.color_mode='RGBA'
c=bpy.data.cameras.new('c');c.type='ORTHO';co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;c.clip_end=100;at=Image.new('RGBA',(2048,2048))
al={}
for k,(names,n,rad,W) in enumerate(((('grass_medium_01',),70,.42,1.05),(('shrub_04','shrub_01'),16,.2,.72),(('nettle_plant','periwinkle_plant'),18,.16,.55),(('fern_02',),7,.35,1.25))):
    O=[]
    for a in names:
        q=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{B}/m/{a}/{a}.gltf');O+=[o for o in set(bpy.data.objects)-q if o.type=='MESH']
        if a=='fern_02':
            m=O[0].data.materials[0];t=m.node_tree;im=t.nodes.new('ShaderNodeTexImage');bpy.data.images.load(B+'/fern_alpha');im.image=bpy.data.images[-1] if 0 else [i for i in bpy.data.images if 'fern_alpha' in i.name][0];im.image.colorspace_settings.name='Non-Color';p=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED');t.links.new(im.outputs[0],p.inputs['Alpha'])
    ob=[]
    for i in range(n):
        s=O[i%len(O)];o=bpy.data.objects.new('x',s.data);S.collection.objects.link(o);o.rotation_mode='XYZ';a=rr(0,6.28);d=rad*rr(0,1)**.6;o.location=(np.cos(a)*d,np.sin(a)*d,0);o.rotation_euler=(rr(-.15,.15),rr(-.2,.2),rr(0,6.28));q=rr(.8,1.25);o.scale=(q,)*3;ob.append(o)
    for o in O:o.hide_render=True
    el=.22;d=Vector((0,-np.cos(el),np.sin(el)));c.ortho_scale=W;co.location=Vector((0,0,W*.44))+d*20;co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();r.filepath=f'{B}/../gc{k}.png';bpy.ops.render.render(write_still=True)
    A=np.asarray(Image.open(r.filepath)).astype(float);y,x=np.mgrid[-1:1:1024j,-1:1:1024j];a=A[...,3]*np.clip((1-np.maximum(abs(x),abs(y)))/.05,0,1);ix=EDT(a<140,return_distances=False,return_indices=True);A=A[ix[0],ix[1]];A[...,3]=a;at.paste(Image.fromarray(A.astype('uint8')),(k%2*1024,k//2*1024))
    for o in ob+O:bpy.data.objects.remove(o)
    print('card',k,round(a.mean()),flush=True)
A=np.asarray(at).astype(float).copy();q=A[:1024,:1024];C=q[...,:3];l=C.mean(2);k=np.clip((62-l)/25,0,1)[...,None]*(np.arange(1024)[:,None,None]<800)   # the scan's grass flowers have no colour: make them dry straw
q[...,:3]=C*1.25*(1-k)+np.array([118,126,62.])*(.75+.5*l[...,None]/62)*k;A[1024:,:1024,:3]*=1.15;at=Image.fromarray(np.clip(A,0,255).astype('uint8'))
at.save(OUT+'/cover.webp',quality=82,exact=True);print('cover',os.path.getsize(OUT+'/cover.webp')//1024)
