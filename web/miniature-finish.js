import * as T from './vendor/three/three.module.js';

// A short-range wash in the neutral pose. Accumulate nearby triangle
// area into small cells so a finely tessellated buckle does not blacken
// the entire coat. Bake once into the shared studio skin, never per frame.
export function shadeSeams(mesh){
  mesh.updateMatrixWorld();
  const {attributes:{position,color},index}=mesh.geometry;
  const p=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();
  const vertices=Array.from({length:position.count},(_,i)=>mesh.getVertexPosition(i,new T.Vector3()));
  const normals=vertices.map(()=>new T.Vector3()),cells=new Map();
  const key=p=>Math.floor(p.x*4)+256*Math.floor(p.y*4)+65536*Math.floor(p.z*4);
  for(let i=0;i<index.count;i+=3){
    const ia=index.getX(i),ib=index.getX(i+1),ic=index.getX(i+2);
    const a=vertices[ia],b=vertices[ib],c=vertices[ic];
    const n=ab.subVectors(b,a).cross(ac.subVectors(c,a));
    const area=n.length()*.5;
    if(area<1e-6)continue;
    normals[ia].add(n);normals[ib].add(n);normals[ic].add(n);
    p.copy(a).add(b).add(c).multiplyScalar(1/3);
    const k=key(p);
    let cell=cells.get(k);
    if(!cell){cell={sum:new T.Vector3(),area:0};cells.set(k,cell);}
    cell.sum.addScaledVector(p,area);
    cell.area+=area;
  }
  for(const cell of cells.values())cell.sum.divideScalar(cell.area);
  const offsets=[];
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)
    if(i*i+j*j+k*k<=6)offsets.push(i+j*256+k*65536);
  for(const [i,vertex] of vertices.entries()){
    const base=key(vertex),normal=normals[i].normalize();
    let shade=0;
    for(const offset of offsets){
      const cell=cells.get(base+offset);
      if(!cell)continue;
      const delta=p.subVectors(cell.sum,vertex),d=delta.lengthSq();
      if(d>.29||d<.002)continue;
      const cusp=normal.dot(delta)-.017;
      if(cusp>0)shade+=Math.min(.112,cell.area)*cusp*(1-d/.29)/((d+.017)*Math.sqrt(d));
    }
    const wash=1-(mesh.name==='galley'?.36:.517)*(1-Math.exp(-.448*shade));
    color.setXYZ(i,color.getX(i)*wash,color.getY(i)*wash,color.getZ(i)*(.077+.923*wash));
  }
}

// Material grain is stationary in bind space. Fade the fine weave and
// normal perturbation before they turn into sparkles at map scale.
export function paintFinish(shader){
  const varyings='varying vec3 vFinish; varying vec3 vGrain;\n';
  shader.vertexShader='attribute vec3 finish;\n'+varyings+shader.vertexShader
    .replace('#include <skinnormal_vertex>',`
      #ifdef FIGURE_LAND
        vec3 bindNormal=objectNormal;
      #endif
      #include <skinnormal_vertex>
      #ifdef FIGURE_LAND
        // The IK stretches each segment only along Y. A direction transform
        // exaggerates its folds; use the cofactor of the blended linear map.
        mat3 m=mat3(skinMatrix);
        vec3 corrected=mat3(cross(m[1],m[2]),cross(m[2],m[0]),cross(m[0],m[1]))*bindNormal;
        if(dot(corrected,corrected)>1e-9)objectNormal=corrected;
      #endif`)
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish; vGrain=position;');
  shader.fragmentShader=(varyings+shader.fragmentShader)
    .replace('#include <color_fragment>',`#include <color_fragment>
      float pixel=length(fwidth(vGrain));
      vec2 uv=vec2(vGrain.x+.63*vGrain.z,vGrain.y-.41*vGrain.z);
      float fine=1.-smoothstep(.009,.039,pixel);
      float detail=1.-smoothstep(.037,.186,pixel);
      float textile=smoothstep(.65,.98,vFinish.z);
      float leather=1.-smoothstep(.06,.241,abs(vFinish.z-.48));
      float fur=1.-smoothstep(.04,.26,abs(vFinish.z+.46));
      float fleece=1.-smoothstep(.024,.073,abs(vFinish.z+.604));
      float metal=vFinish.y;
      float wash=sin(7.3*uv.x+sin(11.*uv.y))+cos(13.*uv.y+3.2*uv.x);
      // Cylindrical rows stay round over a bent shoulder. Use an integer
      // number of links so the seam at the back closes without a half ring.
      float linkHeight=0.;
      if(metal>.43&&vFinish.z>.72){
        float jacket=step(.79,vFinish.z);
        float angle=atan(vGrain.x,vGrain.z+.000001);
        vec2 plane=vec2(angle*mix(30.,54.,jacket)/6.283185,
                        vGrain.y*mix(15.3,10.1,jacket));
        float amount=1.-smoothstep(.29,1.46,length(fwidth(plane)));
        vec2 stagger=vec2(.5*mod(floor(plane.y),2.),0.);
        vec2 cell=fract(plane+stagger)-.5;
        float tilt=stagger.x*4.-1.;
        vec2 ring=vec2(1.78*cell.x+.33*cell.y*tilt,1.39*cell.y);
        float radius=length(ring);
        float link=1.-smoothstep(.034,.219,abs(radius-.602));
        float glint=link*pow(max(0.,-ring.y+ring.x*.68),1.66);
        diffuseColor.rgb*=mix(.903,.312+.814*link+2.23*glint,amount);
        linkHeight=.0134*link*amount;
      }
      float grain=sin(uv.x*83.+2.*wash)*cos(uv.y*103.+sin(49.*uv.x));
      float threads=sin(uv.x*122.+uv.y*31.)*cos(uv.y*107.-uv.x*28.);
      float flow=uv.x+.043*sin(5.*uv.y-.327*uv.x)+.016*cos(14.*vGrain.z+3.*uv.y);
      float streak=sin(flow*69.)+.534*sin(216.*flow+1.31*sin(33.*uv.y));
      float tooth=leather*grain+textile*threads+fur*streak*.63
        +step(vFinish.z,-.73)*streak*.8;
      float pigment=.064*wash*detail+.215*tooth*fine;
      vec2 canvasUv=vec2(uv.x+.31*uv.y,uv.y-.19*uv.x);
      float fleck=fract(37.173*fract(dot(floor(canvasUv*52.),vec2(.067301,.239271))))-.5;
      pigment+=.119*fleck*fine;
      #ifdef FIGURE_LAND
        float value=dot(diffuseColor.rgb,vec3(.255,.65,.095));
        float skin=1.-smoothstep(.01,.09,abs(vFinish.z-.16));
        float cloth=leather+textile+fur;
        float mottling=sin(uv.y*4.7+sin(uv.x*7.25))+cos(uv.x*5.4-uv.y*3.73+wash*.44);
        float umber=sin(uv.x*38.+wash+sin(31.*uv.y))*cos(uv.y*42.+.67*wash);
        pigment+=detail*(.059*cloth*mottling+.044*wash*(skin+metal+leather)
          +umber*(.126*metal+.085*leather+.039*textile+.023*skin));
        // The camel coat is wavier than the smooth, directional hair of a horse.
        float lock=flow+.046*wash+.037*cos(7.*uv.y+2.4*flow);
        float tufts=sin(24.*lock+.69*mottling)*cos(16.*uv.y-1.1*wash);
        float curl=cos(109.*lock+3.*tufts)+.471*cos(83.*uv.x+61.*uv.y);
        pigment+=fleece*(.199*tufts*(1.-smoothstep(.069,.271,pixel))+
          detail*(.185*umber+.104*mottling)+fine*(.226*curl+.137*grain));
        // Temper bright dyes and ivory, preserving separation in brown leather.
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(value),.076+.068*metal+.036*skin);
        diffuseColor.rgb*=1.-.134*smoothstep(.117,.812,value);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.023,.917,.855),skin);
      #endif
      diffuseColor.rgb*=1.+clamp(pigment,-.71,.79)*vec3(.96,1.13,1.27);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.875,.946),smoothstep(-.4,.83,-vGrain.y)*leather);
    `)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      // Broaden highlights when a polished facet is smaller than a pixel.
      float variance=dot(fwidth(vNormal),fwidth(vNormal));
      float polished=metal*(.092+.121*smoothstep(.017,.137,pixel));
      roughnessFactor=clamp(vFinish.x+polished+min(.126,variance*.16)
        +.034*wash*detail+.074*tooth*fine,.328,.973);`)
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metal;')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float nap=.0023*tooth+.00068*metal*grain+linkHeight;
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 uAxis=cross(dy,normal),vAxis=cross(normal,dx);
      float area=dot(dx,uAxis);
      vec3 slope=sign(area)*(dFdx(nap)*uAxis+dFdy(nap)*vAxis)/max(.000001,abs(area));
      normal=normalize(normal-fine*clamp(slope,vec3(-.189),vec3(.189)));
    `)
    .replace('#include <opaque_fragment>',`
      float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float windowLight=smoothstep(.14,.84,normal.y+.47*normal.z-.13*normal.x);
      float softbox=pow(max(0.,dot(normal,normalize(vec3(-.56,.24,.81)))),13.);
      vec3 bounce=mix(vec3(.077,.108,.152),vec3(.671,.762,.914),windowLight);
      vec3 skyTint=vec3(1.);
      #ifdef FIGURE_SKY
        skyTint=mix(vec3(1.,.96,.91),vec3(.145,.217,.453),skyState.y)*(1.-skyState.z*.36);
      #endif
      #ifdef FIGURE_LAND
        // A broad sky, warm earth and a narrow horizon in world space.
        // Use a constant eye direction for the two orthographic cameras.
        vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
        vec3 reflection=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float sky=smoothstep(-.24,.394,reflection.y);
        float horizon=1.-smoothstep(.014,.197,abs(reflection.y+.061));
        vec3 ambient=mix(vec3(.237,.172,.119),vec3(.482,.602,.775),sky);
        ambient+=horizon*vec3(.336,.284,.223)+.242*softbox;
        outgoingLight+=skyTint*metal*diffuseColor.rgb*ambient;
        float grazing=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
        outgoingLight+=skyTint*grazing*(.026*textile+.029*fur+.016*leather+.057*metal)*vec3(.82,.917,1.);
        // Narrow lights on the raised forms, warm half-tones on cloth and
        // skin, and a dark return at silhouettes, as on the painted cards.
        float lit=dot(normal,normalize(vec3(-.463,.686,.559)));
        float mid=smoothstep(-.293,.794,lit);
        float edge=1.-smoothstep(.014,.564,max(0.,dot(normal,eye)));
        float stroke=pow(max(0.,dot(normal,normalize(vec3(-.342,.523,.78)))),16.);
        float glint=pow(max(0.,dot(normal,normalize(vec3(.308,.551,.775)))),49.);
        outgoingLight*=mix(.684,1.055,mid)*(1.-(.31+.103*leather)*edge);
        outgoingLight+=skyTint*skin*diffuseColor.rgb*(vec3(.143,.069,.044)+vec3(.429,.365,.244)*mid);
        outgoingLight+=skyTint*vec3(1.,.829,.596)*
          (stroke*(.108*skin+.026*leather+.019*textile+.154*metal+.037*fur)
          +glint*(.031*skin+.423*metal+.015*leather));
        outgoingLight+=skyTint*diffuseColor.rgb*vec3(.205,.171,.142)*mid*(leather+textile+fur);
      #else
        outgoingLight+=skyTint*metal*diffuseColor.rgb*(bounce*.861+.419*softbox);
        float canvas=textile*(1.-metal)*smoothstep(.11,.68,diffuseColor.r);
        vec3 amber=skyTint*diffuseColor.rgb*(.526+.163*windowLight+.095*detail*wash);
        outgoingLight=mix(outgoingLight,outgoingLight*.693+amber,canvas);
        outgoingLight+=skyTint*fresnel*(.061*textile+.041*fur+.028*leather+.102*metal)*vec3(.83,.898,.986);
      #endif
      #include <opaque_fragment>`);
}
