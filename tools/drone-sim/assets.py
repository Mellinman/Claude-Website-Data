# Bakes the jungle map's game assets from Poly Haven scans (CC0): low-poly plants, rocks, the owl, leaf cards and tiling textures.
import bpy,sys,json,os,struct,numpy as np
from mathutils import Vector
from PIL import Image
B,OUT,SC=sys.argv[1:4];blob=b'';head={}
def tri(o,ratio):
    global blob
    if ratio<1:
        m=o.modifiers.new('d','DECIMATE');m.ratio=ratio
    dg=bpy.context.evaluated_depsgraph_get();dg.update();m=bpy.data.meshes.new_from_object(o.evaluated_get(dg));m.calc_loop_triangles()
    vi=np.empty(len(m.loops),int);m.loops.foreach_get('vertex_index',vi);co=np.empty(len(m.vertices)*3);m.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    ln=np.array([tuple(c.vector) for c in m.corner_normals]);uv=np.zeros((len(vi),2))
    if m.uv_layers:u=np.empty(len(vi)*2);m.uv_layers[0].data.foreach_get('uv',u);uv=u.reshape(-1,2)
    t=np.empty(len(m.loop_triangles)*3,int);m.loop_triangles.foreach_get('loops',t)
    P=co[vi][:,[0,2,1]]*[1,1,-1];N=ln[:,[0,2,1]]*[1,1,-1]
    A=np.round(np.concatenate([P*2000,N*100,uv*3000],1)).astype(int);U,inv=np.unique(A,axis=0,return_inverse=True);return U[:,:3]/2000,U[:,3:6]/100,U[:,6:]/3000,inv.reshape(-1)[t]
def put(name,o,ratio,center=True):
    global blob
    P,N,uv,I=tri(o,ratio);lo,hi=P.min(0),P.max(0)
    if center:c=np.array([(lo[0]+hi[0])/2,0,(lo[2]+hi[2])/2]) if center==1 else (lo+hi)/2;P=P-c
    assert len(P)<65536;s=np.abs(P).max();us=max(1,np.abs(uv).max())
    N/=np.maximum(1e-6,np.linalg.norm(N,axis=1,keepdims=True))
    parts=[np.round(P/s*32767).astype('<i2'),np.round(N*127).astype('i1'),np.round(uv/us*32767).astype('<i2'),I.astype('<u2')];off=[]
    for a in parts:
        blob+=b'\0'*(-len(blob)%4);off.append(len(blob));blob+=a.tobytes()
    head[name]=dict(n=len(P),i=len(I),s=float(s),us=float(us),o=off);print(name,len(P),'v',len(I)//3,'t',round(float(s),2),flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def load(a):
    k=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{B}/m/{a}/{a}.gltf');r=[o for o in set(bpy.data.objects)-k if o.type=='MESH'];r.sort(key=lambda o:o.name);return r
def skin(o,name,size):
    m=o.data.materials[0];p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    def im(l):
        n=l.from_node
        while n.type!='TEX_IMAGE':n=next(i for i in n.inputs if i.links).links[0].from_node
        return n.image
    b=Image.open(bpy.path.abspath(im(p.inputs['Base Color'].links[0]).filepath));al=p.inputs['Alpha'].links
    rgb=b.convert('RGB').resize((size,size),Image.LANCZOS)
    if al:rgb.putalpha(Image.open(f'{B}/{name}_alpha').convert('L').resize((size,size),Image.LANCZOS))
    rgb.save(f'{OUT}/{name}.webp',quality=84,method=4,exact=True);print(name,'alpha' if al else 'opaque',os.path.getsize(f'{OUT}/{name}.webp')//1024,'KB')
F=load('fern_02');[put(f'fern{i}',o,r) for i,(o,r) in enumerate(zip(F,(.55,.2,.2,.55)))];skin(F[0],'fern',1024)
F=load('anthurium_botany_01');[put(f'anth{i}',o,min(1,420/len(o.data.polygons))) for i,o in enumerate(F[:1]+F[3:6])];skin(F[0],'anth',1024)
F=load('calathea_orbifolia_01');[put(f'cal{i}',o,min(1,400/len(o.data.polygons))) for i,o in enumerate(F[:3])];skin(F[0],'cal',512)
R=load('rock_moss_set_01');[put(f'rock{i}',R[i],420/len(R[i].data.polygons),2) for i in(0,1,3,4)]
C=load('namaqualand_cliff_02');put('cliff',C[0],1500/len(C[0].data.polygons),2)
with bpy.data.libraries.load(SC) as (a,b):b.meshes=['owl']
o=bpy.data.objects.new('owl',b.meshes[0]);S.collection.objects.link(o);bpy.context.view_layer.update();put('owl',o,5200/len(o.data.polygons),0)
h=json.dumps(head).encode();h+=b' '*(-len(h)%4);open(OUT+'/kit.bin','wb').write(struct.pack('<I',len(h))+h+blob);print('kit',len(blob)//1024,'KB')
# leaf cards: orthographic pictures of real foliage on a clear background
for o in list(S.objects):bpy.data.objects.remove(o)
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=1.25
r=S.render;r.engine='CYCLES';S.cycles.samples=20;S.cycles.use_denoising=False;S.cycles.transparent_max_bounces=32;r.film_transparent=True;r.resolution_x=r.resolution_y=1024;S.view_settings.view_transform='Standard';r.image_settings.color_mode='RGBA'
c=bpy.data.cameras.new('c');c.type='ORTHO';co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;c.clip_end=500
at=Image.new('RGBA',(2048,2048))
for k,(a,rx,el) in enumerate((('jacaranda_tree',None,.5),('tree_small_02',None,.35),('pachira_aquatica_01','leaves_d',.3),('island_tree_02',None,.6))):
    O=[]
    for o in load(a):
        if rx and rx not in o.name:bpy.data.objects.remove(o)
        else:O.append(o)
    bpy.context.view_layer.update();P=[o.matrix_world@Vector(q) for o in O for q in o.bound_box];lo=Vector([min(p[i] for p in P) for i in range(3)]);hi=Vector([max(p[i] for p in P) for i in range(3)])
    ce=(lo+hi)/2
    if k in(0,1,3):ce.z=lo.z+(hi.z-lo.z)*.6
    d=Vector((0,-np.cos(el),np.sin(el)));co.location=ce+d*60;co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();c.ortho_scale=max((hi-lo).x,(hi-lo).z)*(.93 if k!=2 else 1.05)
    r.filepath=f'{OUT}/../../../../card{k}.png';bpy.ops.render.render(write_still=True);im=Image.open(r.filepath);A=np.asarray(im).astype(float)
    y,x=np.mgrid[-1:1:1024j,-1:1:1024j];fade=np.clip((1-np.maximum(abs(x),abs(y)))/.06,0,1);al=A[...,3]*fade
    from scipy.ndimage import distance_transform_edt as E
    ix=E(al<140,return_distances=False,return_indices=True);A=A[ix[0],ix[1]];A[...,3]=al;at.paste(Image.fromarray(A.astype('uint8')),(k%2*1024,k//2*1024))
    for o in O:bpy.data.objects.remove(o)
    print('card',a,flush=True)
at.save(OUT+'/cards.webp',quality=82,exact=True)
# tiling surfaces, 1024 px
def T(n,k):return np.asarray(Image.open(f'{B}/t/{n}_{k}.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS)).astype(float)
def sv(n,a,q=84):Image.fromarray(np.clip(a,0,255).astype('uint8')).save(f'{OUT}/{n}.jpg',quality=q)
def des(a,s):g=a.mean(2,keepdims=True);return g+(a-g)*s
s=.55*T('rock_face_03','Diffuse')+.45*T('mossy_rock','Diffuse');s=des(s,.4);s=s/s.mean()*150*np.array([1.04,1,.92]);sv('stone',s);sv('stone_n',T('rock_face_03','nor_gl'),88)
p=des(T('monastery_stone_floor','Diffuse'),.4)
sv('moss',T('forrest_ground_01','Diffuse')*.45+T('moss_wood','Diffuse')*.45);sv('ground',T('brown_mud_leaves_01','Diffuse')*.5+T('forest_leaves_02','Diffuse')*.4);sv('ground_n',T('forest_leaves_02','nor_gl'),86);sv('bark',des(T('bark_willow_02','Diffuse'),.8)*np.array([.86,.78,.68]));sv('bark_n',T('bark_willow_02','nor_gl'),88)
